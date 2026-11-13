import pandas as pd
import joblib

# Load actual CampusPulse data
data = pd.read_csv(
    "campuspulse_daily_data.csv",
    header=None,
    names=[
        "meal_date",
        "total_student_responses",
        "yes_count",
        "maybe_count",
        "no_count",
        "meals_prepared",
        "meals_sold",
        "leftovers"
    ]
)

# Display the dataset
print("CAMPUSPULSE ACTUAL DATA")
print(data)

# Display dataset information
print("\nDATASET INFORMATION")
print(data.info())

# Display basic statistics
print("\nDATASET SUMMARY")
print(data.describe())
print("\nDATA VALIDATION")

data["calculated_leftovers"] = (
    data["meals_prepared"] - data["meals_sold"]
)

data["is_valid"] = (
    data["calculated_leftovers"] == data["leftovers"]
)

print(data[[
    "meal_date",
    "meals_prepared",
    "meals_sold",
    "leftovers",
    "is_valid"
]])
# Separate input features (X)
X = data[
    [
        "total_student_responses",
        "yes_count",
        "maybe_count",
        "no_count"
    ]
]

# Separate target variable (y)
y = data["meals_sold"]

print("\nINPUT FEATURES (X)")
print(X)

print("\nTARGET VARIABLE (y)")
print(y)

print("\nACTUAL DATASET SIZE")
print("Total records:", len(data))

print("\nRECORDS NEEDED")
print("Current records:", len(data))
print("Training status: Not enough data for reliable ML training")

# Load the existing synthetic dataset
synthetic_data = pd.read_excel(
    "campuspulse_complete_synthetic_dataset.xlsx"
)

print("\nSYNTHETIC DATASET")
print("Total records:", len(synthetic_data))
print("Columns:")
print(synthetic_data.columns.tolist())

print("\nACTUAL DATASET")
print("Total records:", len(data))
print("Columns:")
print(data.columns.tolist())

print("\nCOMMON COLUMNS")
common_columns = set(synthetic_data.columns) & set(data.columns)
print(common_columns)


# Convert synthetic meal-wise data into daily data

synthetic_daily = (
    synthetic_data.groupby("record_date")
    .agg({
        "yes_count": "sum",
        "maybe_count": "sum",
        "no_count": "sum",
        "meals_prepared": "sum",
        "meals_sold": "sum",
        "leftovers": "sum"
    })
    .reset_index()
)

# Calculate total student responses
synthetic_daily["total_student_responses"] = (
    synthetic_daily["yes_count"]
    + synthetic_daily["maybe_count"]
    + synthetic_daily["no_count"]
)

print("\nSYNTHETIC DAILY DATA")
print(synthetic_daily.head())

print("\nTOTAL SYNTHETIC DAILY RECORDS:")
print(len(synthetic_daily))

# Compare synthetic and actual daily data

comparison_columns = [
    "yes_count",
    "maybe_count",
    "no_count",
    "meals_prepared",
    "meals_sold",
    "leftovers",
    "total_student_responses"
]

print("\nSYNTHETIC DATA RANGES")
print(synthetic_daily[comparison_columns].describe())

print("\nACTUAL DATA RANGES")
print(data[comparison_columns].describe())

print("\nCORRELATION IN SYNTHETIC DATA")

correlation = synthetic_daily[
    ["total_student_responses", "yes_count",
     "maybe_count", "no_count", "meals_sold"]
].corr()

print(correlation["meals_sold"])

import matplotlib.pyplot as plt

plt.figure(figsize=(8, 5))

plt.scatter(
    synthetic_daily["total_student_responses"],
    synthetic_daily["meals_sold"]
)

plt.xlabel("Total Student Responses")
plt.ylabel("Meals Sold")
plt.title("Student Responses vs Meals Sold (Synthetic Data)")

plt.grid(True)
plt.show()

# Yes responses vs meals sold

plt.figure(figsize=(8, 5))

plt.scatter(
    synthetic_daily["yes_count"],
    synthetic_daily["meals_sold"]
)

plt.xlabel("Yes Responses")
plt.ylabel("Meals Sold")
plt.title("Yes Responses vs Meals Sold (Synthetic Data)")

plt.grid(True)
plt.show()

# FEATURE IMPORTANCE ANALYSIS

model_data = joblib.load("ml_model.pkl")

trained_model = model_data["model"]
feature_columns = model_data["feature_columns"]

importance_df = pd.DataFrame({
    "Feature": feature_columns,
    "Importance": trained_model.feature_importances_
})

importance_df = importance_df.sort_values(
    by="Importance",
    ascending=False
)

print("\nFEATURE IMPORTANCE")
print(importance_df)

# Plot feature importance

plt.figure(figsize=(9, 5))

plt.barh(
    importance_df["Feature"],
    importance_df["Importance"]
)

plt.xlabel("Importance Score")
plt.ylabel("Features")
plt.title("Random Forest Feature Importance")

plt.gca().invert_yaxis()
plt.tight_layout()
plt.show()