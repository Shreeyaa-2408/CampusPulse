
import pandas as pd
from pathlib import Path
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error
import joblib

# Project paths
PROJECT_DIR = Path(__file__).resolve().parent.parent

DATA_PATH = PROJECT_DIR / "campuspulse_complete_synthetic_dataset.xlsx"
MODEL_PATH = PROJECT_DIR / "ml_model.pkl"

# Read daily meal data from Excel
df = pd.read_excel(
    DATA_PATH,
    sheet_name="daily_meal_summary"
)

# Select input features
features = [
    "yes_count",
    "maybe_count",
    "no_count",
    "meal_type"
]

# Convert meal categories into numerical columns
X = pd.get_dummies(
    df[features],
    columns=["meal_type"],
    dtype=int
)

# Actual meals sold are the prediction target
y = df["meals_sold"]

# Split data into training and testing sets
X_train, X_test, y_train, y_test = train_test_split(
    X,
    y,
    test_size=0.2,
    random_state=42
)

# Train Random Forest model
model = RandomForestRegressor(
    n_estimators=200,
    random_state=42
)

model.fit(X_train, y_train)

# Evaluate model
predictions = model.predict(X_test)

mae = mean_absolute_error(y_test, predictions)

print("CampusPulse ML Model Training")
print("-----------------------------")
print("Total records:", len(df))
print("Meal categories:", df["meal_type"].unique())
print("Training records:", len(X_train))
print("Testing records:", len(X_test))
print("Mean Absolute Error:", round(mae, 2), "meals")

# Save model and feature columns together
joblib.dump(
    {
        "model": model,
        "feature_columns": X.columns.tolist()
    },
    MODEL_PATH
)

print("\nUpdated ML model saved successfully!")

# Test one prediction
sample = pd.DataFrame([{
    "yes_count": 30,
    "maybe_count": 10,
    "no_count": 5,
    "meal_type": "breakfast"
}])

sample_encoded = pd.get_dummies(
    sample,
    columns=["meal_type"],
    dtype=int
)

sample_encoded = sample_encoded.reindex(
    columns=X.columns,
    fill_value=0
)

result = model.predict(sample_encoded)[0]

print("\nSample breakfast prediction:", round(result), "meals")
