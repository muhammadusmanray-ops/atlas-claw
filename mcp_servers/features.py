import pandas as pd
import numpy as np
from sklearn.preprocessing import StandardScaler
import sys
import os

def engineer_features(input_path, output_path, target_col=None):
    print(f"Engineering features from {input_path}...")
    try:
        df = pd.read_csv(input_path)
        
        # Detect target column (last column or named 'target') if not provided
        if not target_col:
            for col in ['target', 'label', 'class', 'output', 'y']:
                if col in df.columns:
                    target_col = col
                    break
            if target_col is None:
                target_col = df.columns[-1]
        
        # Store target separately -- DO NOT SCALE IT
        target = df[target_col].copy()
        
        # Get only numeric feature columns (exclude target and id-like columns)
        feature_cols = [c for c in df.columns if c != target_col]
        
        # Identify and drop text/object id-like columns (unique string identifier)
        # BUG FIX: Never drop columns if dataset is very small (e.g. < 50 rows)
        id_cols = []
        if len(df) > 50:
            id_cols = [c for c in feature_cols if df[c].nunique() == len(df) and ('id' in c.lower() or df[c].dtype == 'object')]
        
        feature_cols = [c for c in feature_cols if c not in id_cols]
        
        print(f"Features: {feature_cols} | Target: {target_col} | Dropped ID cols: {id_cols}")
        
        X = df[feature_cols].copy()
        
        # Fill missing values
        for col in X.select_dtypes(include=[np.number]).columns:
            X[col].fillna(X[col].median(), inplace=True)
        
        # Scale only numeric features (NOT target)
        numeric_cols = X.select_dtypes(include=[np.number]).columns.tolist()
        if numeric_cols:
            scaler = StandardScaler()
            X[numeric_cols] = scaler.fit_transform(X[numeric_cols])
        
        # Add interaction features
        if len(numeric_cols) >= 2:
            X['feature_interaction'] = X[numeric_cols[0]] * X[numeric_cols[1]]
            X['feature_sum'] = X[numeric_cols].sum(axis=1)
        
        # Put target back UNSCALED
        X[target_col] = target.values
        
        X.to_csv(output_path, index=False)
        print(f"Feature engineering complete. Shape: {X.shape}. Saved to {output_path}")
        return True
        
    except Exception as e:
        print(f"Error during feature engineering: {str(e)}")
        import traceback
        traceback.print_exc()
        return False

if __name__ == "__main__":
    if len(sys.argv) < 3:
        print("Usage: python features.py <input_csv> <output_csv> [target_col]")
        sys.exit(1)
        
    target_col = sys.argv[3] if len(sys.argv) > 3 else None
    engineer_features(sys.argv[1], sys.argv[2], target_col)
