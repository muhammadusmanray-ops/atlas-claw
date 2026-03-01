import pandas as pd
import numpy as np
import sys
import os

def clean_data(input_path, output_path):
    print(f"Starting data cleaning for {input_path}...")
    try:
        df = pd.read_csv(input_path)
        
        # 1. Handle missing values
        print("Handling missing values...")
        # Fill numeric with median
        numeric_cols = df.select_dtypes(include=[np.number]).columns
        df[numeric_cols] = df[numeric_cols].fillna(df[numeric_cols].median())
        
        # Fill categorical with mode
        categorical_cols = df.select_dtypes(include=['object']).columns
        for col in categorical_cols:
            df[col] = df[col].fillna(df[col].mode()[0])
            
        # 2. Remove duplicates
        print("Removing duplicates...")
        initial_rows = len(df)
        df.drop_duplicates(inplace=True)
        print(f"Removed {initial_rows - len(df)} duplicate rows.")
        
        # 3. Remove outliers (simple IQR method)
        print("Removing outliers...")
        for col in numeric_cols:
            Q1 = df[col].quantile(0.25)
            Q3 = df[col].quantile(0.75)
            IQR = Q3 - Q1
            lower_bound = Q1 - 1.5 * IQR
            upper_bound = Q3 + 1.5 * IQR
            df = df[(df[col] >= lower_bound) & (df[col] <= upper_bound)]
            
        # Save cleaned data
        df.to_csv(output_path, index=False)
        print(f"Data cleaning complete. Saved to {output_path}")
        return True
        
    except Exception as e:
        print(f"Error during cleaning: {str(e)}")
        return False

if __name__ == "__main__":
    if len(sys.argv) < 3:
        print("Usage: python cleaner.py <input_csv> <output_csv>")
        sys.exit(1)
        
    clean_data(sys.argv[1], sys.argv[2])
