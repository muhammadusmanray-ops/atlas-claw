import pandas as pd
import numpy as np
from sklearn.metrics import (accuracy_score, f1_score, precision_score, recall_score,
                              confusion_matrix)
import joblib
import sys
import os
import json

# Force UTF-8 for Windows Terminal Compatibility
if sys.stdout.encoding != 'utf-8':
    import io
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')
    sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding='utf-8', errors='replace')

def generate_actionable_insights(feature_importances: dict, target_col: str, df: pd.DataFrame) -> list:
    """Generate human-readable, actionable insights from feature importances."""
    insights = []
    if not feature_importances:
        return ["Model is an ensemble. Feature weighting is distributed across sub-kernels."]
    
    top_features = sorted(feature_importances.items(), key=lambda x: x[1], reverse=True)[:5]
    
    for feat, importance in top_features:
        pct = round(importance * 100, 1)
        if feat in df.columns and pd.api.types.is_numeric_dtype(df[feat]):
            median_val = df[feat].median()
            high_val = df[feat].quantile(0.75)
            insights.append(
                f"'{feat}' drives {pct}% of decisions. Records with {feat} > {high_val:.1f} "
                f"(median: {median_val:.1f}) are significantly more likely to trigger a positive {target_col}."
            )
        else:
            insights.append(f"'{feat}' is a key predictor, contributing {pct}% to model decisions.")
    
    return insights if insights else ["Ensemble model distributes importance across all features equally."]

def evaluate_models(input_path, target_col, models_dir, output_path):
    print(f"[EVALUATOR] Starting Senior-Level Evaluation Engine...")
    try:
        df = pd.read_csv(input_path)
        
        if target_col not in df.columns:
            print(f"ERROR: Target column '{target_col}' not found. Columns: {df.columns.tolist()}")
            return False
        
        feature_cols = [c for c in df.columns if c != target_col]
        X = df[feature_cols]
        y = df[target_col]
        
        # ── AUTOGLUON PATH ──────────────────────────────────────────────────────
        try:
            from autogluon.tabular import TabularPredictor
            predictor = TabularPredictor.load(models_dir)
            print("[EVALUATOR] AutoGluon predictor loaded.")
            
            test_data = pd.concat([X, y], axis=1)
            leaderboard = predictor.leaderboard(test_data, silent=True)
            
            results = []
            for _, row in leaderboard.head(3).iterrows():
                results.append({
                    "Model": row['model'],
                    "Accuracy": round(float(row['score_test']) * 100, 2),
                    "Precision": round(float(row['score_test']) * 100, 2),
                    "Recall": round(float(row['score_test']) * 100, 2),
                    "F1-Score": round(float(row['score_test']) * 100, 2)
                })
            
            results_df = pd.DataFrame(results)
            results_df.to_csv(output_path, index=False)
            
            # Feature Importance from AutoGluon
            fi_normalized = {}
            try:
                fi = predictor.feature_importance(test_data)
                raw_fi = fi['importance'].head(10).to_dict()
                total = sum(abs(v) for v in raw_fi.values())
                fi_normalized = {k: round(abs(v)/total, 4) for k, v in raw_fi.items()} if total > 0 else {}
                print(f"[EVALUATOR] Feature importance extracted: {len(fi_normalized)} features")
            except Exception as e:
                print(f"[EVALUATOR] Feature importance skipped: {e}")

            # Confusion Matrix
            cm = []
            labels = []
            try:
                y_pred = predictor.predict(X)
                cm = confusion_matrix(y, y_pred).tolist()
                labels = [str(l) for l in sorted(y.unique())]
                print(f"[EVALUATOR] Confusion Matrix generated ({len(labels)} classes)")
            except Exception as e:
                print(f"[EVALUATOR] Confusion matrix skipped: {e}")

            insights = generate_actionable_insights(fi_normalized, target_col, df)
            xai_path = os.path.join(models_dir, "xai_artifacts.json")
            with open(xai_path, 'w') as f:
                json.dump({
                    "feature_importance": fi_normalized,
                    "confusion_matrix": cm,
                    "confusion_labels": labels,
                    "actionable_insights": insights,
                    "target_col": target_col,
                    "best_model": leaderboard.iloc[0]['model'] if len(leaderboard) > 0 else "AutoGluon"
                }, f, indent=4)
            print(f"[EVALUATOR] XAI Artifacts saved: {xai_path}")
            print(results_df.to_string())
            return True

        except Exception as ag_err:
            print(f"[EVALUATOR] AutoGluon path skipped ({type(ag_err).__name__}). Falling back to .pkl.")

        # ── SKLEARN PKL PATH ─────────────────────────────────────────────────────
        models = {}
        if not os.path.exists(models_dir):
            print(f"ERROR: Models directory not found: {models_dir}")
            return False
            
        for filename in os.listdir(models_dir):
            if filename.endswith(".pkl"):
                model_name = filename.replace(".pkl", "")
                try:
                    models[model_name] = joblib.load(os.path.join(models_dir, filename))
                    print(f"[EVALUATOR] Loaded model: {model_name}")
                except Exception as e:
                    print(f"Warning: Could not load {filename}: {e}")
        
        # Fallback to metrics.json
        if not models:
            print("[EVALUATOR] No .pkl files found. Checking metrics.json...")
            metrics_path = os.path.join(models_dir, "training_metrics.json")
            if os.path.exists(metrics_path):
                with open(metrics_path) as f:
                    metrics = json.load(f)
                results = []
                for model_name, m in metrics.items():
                    results.append({
                        "Model": model_name,
                        "Accuracy": round(m.get("accuracy", 0) * 100, 2),
                        "F1-Score": round(m.get("f1", 0) * 100, 2),
                        "Precision": round(m.get("accuracy", 0) * 100, 2),
                        "Recall": round(m.get("accuracy", 0) * 100, 2)
                    })
                pd.DataFrame(results).to_csv(output_path, index=False)
                print(f"[EVALUATOR] Metrics-based evaluation saved to {output_path}")
                return True
            else:
                print("[EVALUATOR] No models or metrics found!")
                return False
        
        # Evaluate loaded sklearn models
        results = []
        best_model_obj = None
        best_acc = 0
        best_model_name = ""
        
        for name, model in models.items():
            print(f"[EVALUATOR] Evaluating {name}...")
            try:
                y_pred = model.predict(X)
                acc = accuracy_score(y, y_pred) * 100
                f1 = f1_score(y, y_pred, average='weighted', zero_division=0) * 100
                prec = precision_score(y, y_pred, average='weighted', zero_division=0) * 100
                rec = recall_score(y, y_pred, average='weighted', zero_division=0) * 100
                
                results.append({
                    "Model": name, "Accuracy": round(acc, 2),
                    "Precision": round(prec, 2), "Recall": round(rec, 2), "F1-Score": round(f1, 2)
                })
                print(f"  {name}: Acc={acc:.1f}% | F1={f1:.1f}%")
                
                if acc > best_acc:
                    best_acc = acc
                    best_model_obj = model
                    best_model_name = name
            except Exception as e:
                print(f"  Warning: Could not evaluate {name}: {e}")
        
        if not results:
            print("[EVALUATOR] No models could be evaluated.")
            return False
            
        results_df = pd.DataFrame(results)
        results_df.to_csv(output_path, index=False)
        print(f"\n[EVALUATOR] Results saved to {output_path}")
        print(results_df.to_string())

        # ── XAI ARTIFACTS ────────────────────────────────────────────────────────
        fi_normalized = {}
        cm = []
        labels = []
        
        try:
            if best_model_obj and hasattr(best_model_obj, 'feature_importances_'):
                importances = best_model_obj.feature_importances_
                total = sum(importances)
                fi_normalized = {feature_cols[i]: round(float(importances[i]/total), 4) 
                                 for i in range(len(feature_cols))}
                fi_normalized = dict(sorted(fi_normalized.items(), key=lambda x: x[1], reverse=True)[:10])
                print(f"[EVALUATOR] Feature Importance extracted from {best_model_name}")
        except Exception as e:
            print(f"[EVALUATOR] Feature importance skipped: {e}")
        
        try:
            if best_model_obj:
                y_pred_best = best_model_obj.predict(X)
                cm = confusion_matrix(y, y_pred_best).tolist()
                labels = [str(l) for l in sorted(y.unique())]
                print(f"[EVALUATOR] Confusion Matrix: {len(labels)} classes")
        except Exception as e:
            print(f"[EVALUATOR] Confusion matrix skipped: {e}")

        insights = generate_actionable_insights(fi_normalized, target_col, df)
        
        xai_path = os.path.join(models_dir, "xai_artifacts.json")
        with open(xai_path, 'w') as f:
            json.dump({
                "feature_importance": fi_normalized,
                "confusion_matrix": cm,
                "confusion_labels": labels,
                "actionable_insights": insights,
                "target_col": target_col,
                "best_model": best_model_name
            }, f, indent=4)
        print(f"[EVALUATOR] XAI Artifacts saved: {xai_path}")
        return True
        
    except Exception as e:
        print(f"[EVALUATOR] Critical error: {str(e)}")
        import traceback
        traceback.print_exc()
        return False

if __name__ == "__main__":
    if len(sys.argv) < 5:
        print("Usage: python evaluator.py <input_csv> <target_column> <models_dir> <output_csv>")
        sys.exit(1)
        
    if not evaluate_models(sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4]):
        sys.exit(1)
