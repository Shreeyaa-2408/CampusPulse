
import os
import joblib
import pandas as pd
import jwt

from pathlib import Path
from datetime import date, datetime, timedelta, timezone
from typing import Literal

from fastapi import FastAPI, HTTPException, Depends, UploadFile, File, Form
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.middleware.cors import CORSMiddleware

from dotenv import load_dotenv
from sqlalchemy import create_engine, text
from sqlalchemy.engine import URL
from sqlalchemy.exc import IntegrityError

from pydantic import BaseModel
from pwdlib import PasswordHash

from fastapi.staticfiles import StaticFiles
from uuid import uuid4

load_dotenv()

# Student authentication configuration

password_hash = PasswordHash.recommended()

security = HTTPBearer()

JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY")

if not JWT_SECRET_KEY:
    raise RuntimeError("JWT_SECRET_KEY is missing from the .env file")

JWT_ALGORITHM = "HS256"

ACCESS_TOKEN_EXPIRE_MINUTES = 60

# Student signup request

class StudentSignupInput(BaseModel):
    name: str
    email: str
    student_id: str
    password: str


# Student login request

class StudentLoginInput(BaseModel):
    email: str
    password: str

# Create community post request

class CommunityPostInput(BaseModel):
    content: str


# Add comment request

class CommunityCommentInput(BaseModel):
    content: str

app = FastAPI(title="CampusPulse API")
# Photo upload configuration
UPLOAD_DIR = Path(__file__).resolve().parent / "uploads"

UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

app.mount(
    "/uploads",
    StaticFiles(directory=UPLOAD_DIR),
    name="uploads"
)

# Load the trained CampusPulse ML model

MODEL_PATH = Path(__file__).resolve().parent.parent / "ml_model.pkl"

# Load the updated ML model and feature columns

model_data = joblib.load(MODEL_PATH)

model = model_data["model"]

feature_columns = model_data["feature_columns"]

print("CampusPulse ML model loaded successfully!")


# Request format for demand prediction

class DemandPredictionRequest(BaseModel):
    yes_count: int
    maybe_count: int
    no_count: int
    meal_type: Literal["breakfast", "lunch", "snacks", "dinner"]


# ML demand prediction API


@app.post("/predict-demand")
def predict_demand(data: DemandPredictionRequest):

    # Validate response counts
    if min(data.yes_count, data.maybe_count, data.no_count) < 0:
        raise HTTPException(
            status_code=400,
            detail="Response counts cannot be negative"
        )

    # Prepare input for the ML model
    input_data = pd.DataFrame([{
        "yes_count": data.yes_count,
        "maybe_count": data.maybe_count,
        "no_count": data.no_count,
        "meal_type": data.meal_type
    }])

    # Convert meal type into model-compatible columns
    input_encoded = pd.get_dummies(
        input_data,
        columns=["meal_type"],
        dtype=int
    )

    # Match the exact columns used during model training
    input_encoded = input_encoded.reindex(
        columns=feature_columns,
        fill_value=0
    )

    # Count total responses
    total_responses = (
        data.yes_count
        + data.maybe_count
        + data.no_count
    )

    # Generate prediction
    if total_responses < 10:
        prediction = (
            data.yes_count + 0.5 * data.maybe_count
        )
        prediction_method = "low_data_estimate"
    else:
        prediction = model.predict(input_encoded)[0]
        prediction_method = "machine_learning"

    # Return prediction
    return {
        "meal_type": data.meal_type,
        "yes_count": data.yes_count,
        "maybe_count": data.maybe_count,
        "no_count": data.no_count,
        "predicted_demand": max(0, int(float(prediction) + 0.5)),
        "prediction_method": prediction_method
    }



app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Read database settings from .env
database_url = URL.create(
    drivername="mysql+pymysql",
    username=os.getenv("DB_USER"),
    password=os.getenv("DB_PASSWORD"),
    host=os.getenv("DB_HOST", "localhost"),
    port=int(os.getenv("DB_PORT", "3306")),
    database=os.getenv("DB_NAME", "campuspulse_db"),
)

engine = create_engine(
    database_url,
    pool_pre_ping=True,
)


# Student signup API

@app.post("/signup")
def signup_student(data: StudentSignupInput):

    name = data.name.strip()
    email = data.email.strip().lower()
    student_id = data.student_id.strip()

    if not name or not email or not student_id:
        raise HTTPException(
            status_code=400,
            detail="All fields are required."
        )

    if len(data.password) < 8:
        raise HTTPException(
            status_code=400,
            detail="Password must be at least 8 characters."
        )

    # Securely hash the password
    hashed_password = password_hash.hash(data.password)

    query = text("""
        INSERT INTO students
        (name, email, student_id, password_hash)
        VALUES (:name, :email, :student_id, :password_hash)
    """)

    try:
        with engine.begin() as connection:
            result = connection.execute(query, {
                "name": name,
                "email": email,
                "student_id": student_id,
                "password_hash": hashed_password
            })

            new_student_id = result.lastrowid

        return {
            "message": "Account created successfully!",
            "student": {
                "id": new_student_id,
                "name": name,
                "email": email,
                "student_id": student_id
            }
        }

    except IntegrityError:
        raise HTTPException(
            status_code=409,
            detail="Email or Student ID is already registered."
        )

# Generate login token

def create_access_token(student_id: int):

    expire = datetime.now(timezone.utc) + timedelta(
        minutes=ACCESS_TOKEN_EXPIRE_MINUTES
    )

    token_data = {
        "sub": str(student_id),
        "exp": expire
    }

    return jwt.encode(
        token_data,
        JWT_SECRET_KEY,
        algorithm=JWT_ALGORITHM
    )


# Student login API

@app.post("/login")
def login_student(data: StudentLoginInput):

    email = data.email.strip().lower()

    query = text("""
        SELECT id, name, email, student_id, password_hash
        FROM students
        WHERE email = :email
    """)

    with engine.connect() as connection:
        student = connection.execute(
            query,
            {"email": email}
        ).mappings().first()

    if not student:
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password."
        )

    if not password_hash.verify(
        data.password,
        student["password_hash"]
    ):
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password."
        )

    access_token = create_access_token(student["id"])

    return {
        "message": "Login successful!",
        "access_token": access_token,
        "token_type": "bearer",
        "student": {
            "id": student["id"],
            "name": student["name"],
            "email": student["email"],
            "student_id": student["student_id"]
        }
    }


# Verify the logged-in student

def get_current_student(
    credentials: HTTPAuthorizationCredentials = Depends(security)
):
    token = credentials.credentials

    try:
        payload = jwt.decode(
            token,
            JWT_SECRET_KEY,
            algorithms=[JWT_ALGORITHM]
        )

        student_id = int(payload.get("sub"))

    except (jwt.InvalidTokenError, TypeError, ValueError):
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired login token."
        )

    query = text("""
        SELECT id, name, email, student_id
        FROM students
        WHERE id = :student_id
    """)

    with engine.connect() as connection:
        student = connection.execute(
            query,
            {"student_id": student_id}
        ).mappings().first()

    if not student:
        raise HTTPException(
            status_code=401,
            detail="Student account not found."
        )

    return dict(student)


# Create a community post

@app.post("/community/posts")
def create_community_post(
    data: CommunityPostInput,
    student: dict = Depends(get_current_student)
):
    content = data.content.strip()

    if not content:
        raise HTTPException(
            status_code=400,
            detail="Post cannot be empty."
        )

    if len(content) > 500:
        raise HTTPException(
            status_code=400,
            detail="Post cannot exceed 500 characters."
        )

    query = text("""
        INSERT INTO community_posts (student_id, content)
        VALUES (:student_id, :content)
    """)

    with engine.begin() as connection:
        result = connection.execute(query, {
            "student_id": student["id"],
            "content": content
        })

        post_id = result.lastrowid

    return {
        "message": "Post created successfully!",
        "post": {
            "id": post_id,
            "name": student["name"],
            "content": content
        }
    }


# Create a community post with an optional photo


@app.post("/community/posts/photo")
async def create_community_photo_post(
    content: str = Form(""),
    image: UploadFile = File(...),
    student: dict = Depends(get_current_student)
):
    content = content.strip()

    allowed_types = {
        "image/jpeg": ".jpg",
        "image/png": ".png",
        "image/webp": ".webp",
        "video/mp4": ".mp4",
        "video/webm": ".webm",
        "video/quicktime": ".mov"
    }

    if image.content_type not in allowed_types:
        raise HTTPException(
            status_code=400,
            detail="Only JPG, PNG, WEBP, MP4, WEBM and MOV files are allowed."
        )

    file_data = await image.read()

    is_video = image.content_type.startswith("video/")

    max_size = 600 * 1024 * 1024 if is_video else 5 * 1024 * 1024

    if len(file_data) > max_size:
        raise HTTPException(
            status_code=400,
            detail="Videos must be below 600 MB and images below 5 MB."
        )

    if not content and not file_data:
        raise HTTPException(
            status_code=400,
            detail="Add text or a media file to your post."
        )

    extension = allowed_types[image.content_type]

    filename = f"{uuid4().hex}{extension}"
    file_path = UPLOAD_DIR / filename

    with open(file_path, "wb") as file:
        file.write(file_data)

    media_path = f"/uploads/{filename}"

    try:
        with engine.begin() as connection:
            result = connection.execute(
                text("""
                    INSERT INTO community_posts
                    (student_id, content, image_path)
                    VALUES (:student_id, :content, :image_path)
                """),
                {
                    "student_id": student["id"],
                    "content": content,
                    "image_path": media_path
                }
            )

            post_id = result.lastrowid

    except Exception:
        file_path.unlink(missing_ok=True)
        raise HTTPException(
            status_code=500,
            detail="Unable to save media post."
        )

    return {
        "message": "Media post created successfully!",
        "post_id": post_id,
        "image_path": media_path,
        "media_type": "video" if is_video else "image"
    }

# Get community posts

# Get community posts

@app.get("/community/posts")
def get_community_posts(
    student: dict = Depends(get_current_student)
):
    query = text("""
        SELECT
            cp.id,
            cp.content,
            cp.image_path,
            cp.created_at,
            s.name,
            COUNT(DISTINCT pl.id) AS likes,
            MAX(
                CASE
                    WHEN pl.student_id = :student_id THEN 1
                    ELSE 0
                END
            ) AS liked
        FROM community_posts cp
        JOIN students s
            ON cp.student_id = s.id
        LEFT JOIN post_likes pl
            ON cp.id = pl.post_id
        GROUP BY
            cp.id,
            cp.content,
            cp.image_path,
            cp.created_at,
            s.name
        ORDER BY cp.created_at DESC, cp.id DESC
    """)

    with engine.connect() as connection:
        posts = connection.execute(
            query,
            {"student_id": student["id"]}
        ).mappings().all()

        result = []

        for post in posts:
            comments = connection.execute(
                text("""
                    SELECT
                        pc.id,
                        pc.content AS text,
                        s.name
                    FROM post_comments pc
                    JOIN students s
                        ON pc.student_id = s.id
                    WHERE pc.post_id = :post_id
                    ORDER BY pc.id ASC
                """),
                {"post_id": post["id"]}
            ).mappings().all()

            result.append({
                **dict(post),
                "liked": bool(post["liked"]),
                "comments": [dict(comment) for comment in comments]
            })

    return result
# Search registered students

@app.get("/students/search")
def search_students(
    q: str = "",
    student: dict = Depends(get_current_student)
):
    search_term = q.strip()

    if len(search_term) < 2:
        return []

    query = text("""
        SELECT id, name
        FROM students
        WHERE name LIKE :search_term
          AND id != :current_student_id
        ORDER BY name ASC
        LIMIT 20
    """)

    with engine.connect() as connection:
        students = connection.execute(
            query,
            {
                "search_term": f"%{search_term}%",
                "current_student_id": student["id"]
            }
        ).mappings().all()

    return [dict(s) for s in students]


# View a student's profile


# View the logged-in student's own profile

@app.get("/students/me/profile")
def get_my_profile(
    current_student: dict = Depends(get_current_student)
):
    with engine.connect() as connection:

        # Get logged-in student's information
        student = connection.execute(
            text("""
                SELECT id, name, email, student_id, about, created_at
                FROM students
                WHERE id = :student_id
            """),
            {"student_id": current_student["id"]}
        ).mappings().first()

        if not student:
            raise HTTPException(
                status_code=404,
                detail="Student profile not found."
            )

        # Get the student's own community posts
        posts = connection.execute(
            text("""
                SELECT
                    id,
                    content,
                    image_path,
                    created_at
                FROM community_posts
                WHERE student_id = :student_id
                ORDER BY created_at DESC, id DESC
            """),
            {"student_id": current_student["id"]}
        ).mappings().all()

    return {
        "student": dict(student),
        "posts": [dict(post) for post in posts]
    }


# Like or unlike a community post
# Delete the logged-in student's own community post

@app.delete("/community/posts/{post_id}")
def delete_community_post(
    post_id: int,
    student: dict = Depends(get_current_student)
):
    with engine.begin() as connection:

        # Check that the post belongs to the logged-in student
        post = connection.execute(
            text("""
                SELECT id, image_path
                FROM community_posts
                WHERE id = :post_id
                  AND student_id = :student_id
            """),
            {
                "post_id": post_id,
                "student_id": student["id"]
            }
        ).mappings().first()

        if not post:
            raise HTTPException(
                status_code=404,
                detail="Post not found or you do not have permission to delete it."
            )

        # Delete associated likes and comments
        connection.execute(
            text("DELETE FROM post_likes WHERE post_id = :post_id"),
            {"post_id": post_id}
        )

        connection.execute(
            text("DELETE FROM post_comments WHERE post_id = :post_id"),
            {"post_id": post_id}
        )

        # Delete the post
        connection.execute(
            text("""
                DELETE FROM community_posts
                WHERE id = :post_id
                  AND student_id = :student_id
            """),
            {
                "post_id": post_id,
                "student_id": student["id"]
            }
        )

    # Delete the uploaded media file, if one exists
    if post["image_path"]:
        filename = Path(post["image_path"]).name
        file_path = UPLOAD_DIR / filename
        file_path.unlink(missing_ok=True)

    return {
        "message": "Post deleted successfully!"
    }
# Update the logged-in student's About section

class StudentAboutInput(BaseModel):
    about: str


@app.put("/students/me/about")
def update_my_about(
    data: StudentAboutInput,
    student: dict = Depends(get_current_student)
):
    about = data.about.strip()

    if len(about) > 300:
        raise HTTPException(
            status_code=400,
            detail="About section cannot exceed 300 characters."
        )

    with engine.begin() as connection:
        connection.execute(
            text("""
                UPDATE students
                SET about = :about
                WHERE id = :student_id
            """),
            {
                "about": about,
                "student_id": student["id"]
            }
        )

    return {
        "message": "About section updated successfully!",
        "about": about
    }

@app.post("/community/posts/{post_id}/like")
def toggle_post_like(
    post_id: int,
    student: dict = Depends(get_current_student)
):
    with engine.begin() as connection:

        # Check whether the post exists
        post = connection.execute(
            text("""
                SELECT id FROM community_posts
                WHERE id = :post_id
            """),
            {"post_id": post_id}
        ).first()

        if not post:
            raise HTTPException(
                status_code=404,
                detail="Post not found."
            )

        # Check whether this student already liked it
        existing_like = connection.execute(
            text("""
                SELECT id FROM post_likes
                WHERE post_id = :post_id
                  AND student_id = :student_id
            """),
            {
                "post_id": post_id,
                "student_id": student["id"]
            }
        ).first()

        if existing_like:
            connection.execute(
                text("""
                    DELETE FROM post_likes
                    WHERE post_id = :post_id
                      AND student_id = :student_id
                """),
                {
                    "post_id": post_id,
                    "student_id": student["id"]
                }
            )
            liked = False

        else:
            connection.execute(
                text("""
                    INSERT INTO post_likes (post_id, student_id)
                    VALUES (:post_id, :student_id)
                """),
                {
                    "post_id": post_id,
                    "student_id": student["id"]
                }
            )
            liked = True

        # Get updated like count
        likes = connection.execute(
            text("""
                SELECT COUNT(*) FROM post_likes
                WHERE post_id = :post_id
            """),
            {"post_id": post_id}
        ).scalar()

    return {
        "message": "Like status updated successfully!",
        "liked": liked,
        "likes": likes
    }

# Add a comment to a community post

@app.post("/community/posts/{post_id}/comments")
def add_community_comment(
    post_id: int,
    data: CommunityCommentInput,
    student: dict = Depends(get_current_student)
):
    content = data.content.strip()

    if not content:
        raise HTTPException(status_code=400, detail="Comment cannot be empty.")

    if len(content) > 250:
        raise HTTPException(status_code=400, detail="Comment cannot exceed 250 characters.")

    with engine.begin() as connection:
        post = connection.execute(
            text("SELECT id FROM community_posts WHERE id = :post_id"),
            {"post_id": post_id}
        ).first()

        if not post:
            raise HTTPException(status_code=404, detail="Post not found.")

        result = connection.execute(
            text("""
                INSERT INTO post_comments (post_id, student_id, content)
                VALUES (:post_id, :student_id, :content)
            """),
            {
                "post_id": post_id,
                "student_id": student["id"],
                "content": content
            }
        )

        comment_id = result.lastrowid

    return {
        "message": "Comment added successfully!",
        "comment": {
            "id": comment_id,
            "name": student["name"],
            "text": content
        }
    }

@app.get("/")
def home():
    return {"message": "CampusPulse backend is running!"}

@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "project": "CampusPulse"
    }

@app.get("/db-check")
def database_check():
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
        return {
            "status": "connected",
            "database": "campuspulse_db"
        }
    except Exception:
        return {
            "status": "error",
            "message": "Database connection failed. Check your .env settings and MySQL service."
        }

class QuestionnaireInput(BaseModel):
    student_identifier: str | None = None
    meal_date: date
    meal_type: Literal["breakfast", "lunch", "snacks", "dinner"] = "lunch"
    plans_to_eat: Literal["yes", "maybe", "no"]

class CanteenResultsInput(BaseModel):
    meals_prepared: int
    meals_sold: int
    leftovers: int

@app.post("/questionnaire")
def submit_questionnaire(data: QuestionnaireInput):
    query = text("""
        INSERT INTO questionnaire_responses
        (student_identifier, meal_date, meal_type, plans_to_eat)
        VALUES (:student_identifier, :meal_date, :meal_type, :plans_to_eat)
    """)

    try:
        with engine.begin() as connection:
            result = connection.execute(query, data.model_dump())
            response_id = result.lastrowid

        return {
            "message": "Questionnaire response saved successfully",
            "id": response_id
        }
    except Exception:
        raise HTTPException(
            status_code=500,
            detail="Could not save questionnaire response"
        )



@app.get("/demand-summary")
def demand_summary():

    query = text("""
        SELECT
            meal_type,
            plans_to_eat,
            COUNT(*) AS total
        FROM questionnaire_responses
        WHERE meal_date = CURDATE()
        GROUP BY meal_type, plans_to_eat
    """)

    with engine.connect() as connection:
        rows = connection.execute(query).mappings().all()

    meal_types = ["breakfast", "lunch", "snacks", "dinner"]

    meal_counts = {
        meal: {"yes": 0, "maybe": 0, "no": 0}
        for meal in meal_types
    }

    for row in rows:
        meal = row["meal_type"]
        response = row["plans_to_eat"]

        if meal in meal_counts and response in meal_counts[meal]:
            meal_counts[meal][response] = row["total"]

    counts = {
        "yes": sum(meal_counts[m]["yes"] for m in meal_types),
        "maybe": sum(meal_counts[m]["maybe"] for m in meal_types),
        "no": sum(meal_counts[m]["no"] for m in meal_types)
    }

    total_responses = sum(counts.values())

    # Generate predictions using the same logic as /predict-demand
    meal_predictions = {}
    prediction_methods = {}

    for meal in meal_types:

        input_data = pd.DataFrame([{
            "yes_count": meal_counts[meal]["yes"],
            "maybe_count": meal_counts[meal]["maybe"],
            "no_count": meal_counts[meal]["no"],
            "meal_type": meal
        }])

        input_encoded = pd.get_dummies(
            input_data,
            columns=["meal_type"],
            dtype=int
        )

        input_encoded = input_encoded.reindex(
            columns=feature_columns,
            fill_value=0
        )

        meal_total = (
            meal_counts[meal]["yes"]
            + meal_counts[meal]["maybe"]
            + meal_counts[meal]["no"]
        )

        if meal_total == 0:
            prediction = 0
            method = "no_responses"

        elif meal_total < 10:
            prediction = (
                meal_counts[meal]["yes"]
                + 0.5 * meal_counts[meal]["maybe"]
            )
            method = "low_data_estimate"

        else:
            prediction = model.predict(input_encoded)[0]
            method = "machine_learning"

        meal_predictions[meal] = max(
            0, int(float(prediction) + 0.5)
        )

        prediction_methods[meal] = method

    predicted_demand = sum(meal_predictions.values())

    return {
        "yes": counts["yes"],
        "maybe": counts["maybe"],
        "no": counts["no"],
        "total_responses": total_responses,
        "predicted_demand": predicted_demand,
        "by_meal_type": meal_counts,
        "meal_predictions": meal_predictions,
        "prediction_methods": prediction_methods
    }





@app.post("/canteen-results")
def save_canteen_results(data: CanteenResultsInput):
    if data.meals_prepared < 0 or data.meals_sold < 0 or data.leftovers < 0:
        raise HTTPException(
            status_code=400,
            detail="Meal counts cannot be negative."
        )

    if data.meals_sold > data.meals_prepared:
        raise HTTPException(
            status_code=400,
            detail="Meals sold cannot exceed meals prepared."
        )

    if data.leftovers > data.meals_prepared - data.meals_sold:
        raise HTTPException(
            status_code=400,
            detail="Leftovers cannot exceed unsold prepared meals."
        )

    query = text("""
        INSERT INTO canteen_daily_results
        (record_date, meals_prepared, meals_sold, leftovers)
        VALUES (:record_date, :meals_prepared, :meals_sold, :leftovers)
        ON DUPLICATE KEY UPDATE
            meals_prepared = VALUES(meals_prepared),
            meals_sold = VALUES(meals_sold),
            leftovers = VALUES(leftovers)
    """)

    with engine.begin() as connection:
        connection.execute(query, {
            "record_date": date.today(),
            "meals_prepared": data.meals_prepared,
            "meals_sold": data.meals_sold,
            "leftovers": data.leftovers
        })

    return {
        "message": "Canteen results saved or updated successfully!"
    }


@app.get("/canteen-results")
def get_canteen_results():
    query = text("""
        SELECT
            id,
            record_date,
            meals_prepared,
            meals_sold,
            leftovers,
            created_at
        FROM canteen_daily_results
        ORDER BY record_date DESC, id DESC
    """)

    with engine.connect() as connection:
        rows = connection.execute(query).mappings().all()

    return [dict(row) for row in rows]

@app.get("/canteen-results/today")
def get_today_canteen_results():

    query = text("""
        SELECT
            id,
            record_date,
            meals_prepared,
            meals_sold,
            leftovers,
            created_at
        FROM canteen_daily_results
        WHERE record_date = :today
        ORDER BY id DESC
        LIMIT 1
    """)

    with engine.connect() as connection:
        row = connection.execute(
            query,
            {"today": date.today()}
        ).mappings().first()

    if not row:
        return {
            "meals_prepared": 0,
            "meals_sold": 0,
            "leftovers": 0,
            "waste_percentage": 0
        }

    meals_prepared = row["meals_prepared"]
    leftovers = row["leftovers"]

    waste_percentage = (
        round((leftovers / meals_prepared) * 100, 2)
        if meals_prepared > 0 else 0
    )

    return {
        "record_date": str(row["record_date"]),
        "meals_prepared": meals_prepared,
        "meals_sold": row["meals_sold"],
        "leftovers": leftovers,
        "waste_percentage": waste_percentage
    }
