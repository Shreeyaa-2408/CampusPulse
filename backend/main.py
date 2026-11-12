
import os
import joblib
import pandas as pd
from pathlib import Path
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
from sqlalchemy import create_engine, text
from sqlalchemy.engine import URL
from sqlalchemy.exc import IntegrityError
from datetime import date
from typing import Literal

from fastapi import HTTPException
from pydantic import BaseModel

load_dotenv()

app = FastAPI(title="CampusPulse API")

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
    meal_type: Literal["breakfast", "lunch", "dinner"] = "lunch"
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

    # Calculate totals across all meals for dashboard compatibility
    counts = {
        "yes": sum(meal_counts[m]["yes"] for m in meal_types),
        "maybe": sum(meal_counts[m]["maybe"] for m in meal_types),
        "no": sum(meal_counts[m]["no"] for m in meal_types)
    }

    total_responses = sum(counts.values())

    predicted_demand = round(
        counts["yes"] + counts["maybe"] * 0.5
    )

    # Calculate an initial estimate for each meal
    meal_predictions = {}

    for meal in meal_types:
        meal_predictions[meal] = round(
            meal_counts[meal]["yes"]
            + meal_counts[meal]["maybe"] * 0.5
        )

    return {
        "yes": counts["yes"],
        "maybe": counts["maybe"],
        "no": counts["no"],
        "total_responses": total_responses,
        "predicted_demand": predicted_demand,
        "by_meal_type": meal_counts,
        "meal_predictions": meal_predictions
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
    """)

    try:
        with engine.begin() as connection:
            connection.execute(query, {
                "record_date": date.today(),
                "meals_prepared": data.meals_prepared,
                "meals_sold": data.meals_sold,
                "leftovers": data.leftovers
            })

    except IntegrityError:
        raise HTTPException(
            status_code=409,
            detail="Today's canteen results have already been submitted."
        )

    return {
        "message": "Canteen results saved successfully!"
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
