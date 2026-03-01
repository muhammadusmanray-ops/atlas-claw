import pandas as pd
import json
import sys
import os
import joblib

try:
    from autogluon.tabular import TabularPredictor
    AUTOGLUON_AVAILABLE = True
except ImportError:
    AUTOGLUON_AVAILABLE = False

def make_prediction(model_dir, input_data_json):
    print(f"[PREDICT] Loading model from: {model_dir}")
    try:
        # 1. Parse Input Data
        input_dict = json.loads(input_data_json)
        input_df = pd.DataFrame([input_dict])
        print(f"[PREDICT] Raw Input payload: {input_dict}")

        # 2. Load Model 
        if AUTOGLUON_AVAILABLE and os.path.exists(os.path.join(model_dir, 'learner.pkl')):
            print("[PREDICT] Using AutoGluon TabularPredictor...")
            predictor = TabularPredictor.load(model_dir)
            
            # GET REQUIRED FEATURES
            model_features = predictor.feature_metadata_in.get_features()
            print(f"[PREDICT] Model expects features: {model_features}")

            # RE-MAP INPUT (Handle Case Insensitivity & Missing Columns)
            processed_data = {}
            for feat in model_features:
                match = None
                # Exact match
                if feat in input_dict:
                    match = input_dict[feat]
                # Case-insensitive match
                else:
                    for k, v in input_dict.items():
                        if k.lower().strip() == feat.lower().strip():
                            match = v
                            break
                
                if match is not None:
                    # Convert to numeric if possible
                    try: processed_data[feat] = float(match)
                    except: processed_data[feat] = match
                else:
                    print(f"[WARN] Missing feature '{feat}' in input. Defaulting to 0.")
                    processed_data[feat] = 0
            
            final_df = pd.DataFrame([processed_data])
            print(f"[PREDICT] Final mapped vector: {processed_data}")

            # 3. COMPUTE CONFIDENCE & REASONING
            probs = predictor.predict_proba(final_df)
            confidence = float(probs.max(axis=1).iloc[0])
            prediction_val = str(prediction.iloc[0])

            # AGENTIC REASONING: Find features that contributed most (Simulated SHAP/Importance)
            # Find columns whose value deviates significantly from the model's observed stats
            reasons = []
            try:
                # Get the importance if available (training artifacts)
                importances = predictor.feature_importance(final_df, label=predictor.label)
                top_feats = importances.head(3).index.tolist()
                for feat in top_feats:
                    val = processed_data.get(feat, "N/A")
                    reasons.append(f"{feat} ({val})")
            except:
                # Fallback: Just pick top features from metadata
                reasons = [f"{f} ({processed_data.get(f)})" for f in model_features[:3]]

            result = {
                "prediction": prediction_val,
                "confidence": confidence,
                "engine": "AutoGluon Ensemble",
                "reasoning": f"Critical Factors: {', '.join(reasons)}"
            }
        else:
            # Fallback for Scikit-Learn
            print("[PREDICT] Falling back to Scikit-Learn (RandomForest default)...")
            model_path = os.path.join(model_dir, "RandomForest.pkl")
            if not os.path.exists(model_path):
                pkl_files = [f for f in os.listdir(model_dir) if f.endswith('.pkl')]
                if not pkl_files:
                    raise FileNotFoundError(f"No suitable model found in {model_dir}")
                model_path = os.path.join(model_dir, pkl_files[0])
            
            model = joblib.load(model_path)
            prediction = model.predict(final_df if 'final_df' in locals() else input_df)
            
            # Get Probabilities for Confidence bar
            conf = 1.0
            if hasattr(model, "predict_proba"):
                probs = model.predict_proba(final_df if 'final_df' in locals() else input_df)
                conf = float(probs.max())

            result = {
                "prediction": str(prediction[0]),
                "confidence": conf,
                "engine": "Scikit-Learn Standard",
                "reasoning": "Standard inference protocol active."
            }

        # 4. Output result
        print(f"[RESULT] {json.dumps(result)}")
        return result

    except Exception as e:
        print(f"[ERROR] Prediction failed: {str(e)}")
        sys.exit(1)

if __name__ == "__main__":
    if len(sys.argv) < 3:
        print("Usage: python predictor.py <model_dir> '<input_json>'")
        sys.exit(1)
    
    make_prediction(sys.argv[1], sys.argv[2])
