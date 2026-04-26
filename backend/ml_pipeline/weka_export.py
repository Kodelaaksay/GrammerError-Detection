import os
import pandas as pd
from feature_extraction import extract_features
from train_model import extended_dataset

def export_to_arff():
    print("Generating features for WEKA ARFF export...")
    
    features_list = []
    for sentence, label in extended_dataset:
        feats = extract_features(sentence)
        feats['class_label'] = 'Error' if label == 1 else 'NoError'
        features_list.append(feats)
        
    df = pd.DataFrame(features_list)
    
    # Generate ARFF format manually since it's simple and avoids adding liac-arff dependency
    arff_content = []
    arff_content.append("@RELATION grammar_features")
    arff_content.append("")
    
    for col in df.columns:
        if col == 'class_label':
            arff_content.append(f"@ATTRIBUTE {col} {{Error, NoError}}")
        elif df[col].dtype == 'float64':
            arff_content.append(f"@ATTRIBUTE {col} NUMERIC")
        else:
            arff_content.append(f"@ATTRIBUTE {col} NUMERIC")
            
    arff_content.append("")
    arff_content.append("@DATA")
    
    for _, row in df.iterrows():
        row_values = []
        for col in df.columns:
            if col == 'class_label':
                row_values.append(str(row[col]))
            else:
                row_values.append(str(row[col]))
        arff_content.append(",".join(row_values))
        
    arff_path = os.path.join(os.path.dirname(__file__), "grammar_features.arff")
    with open(arff_path, 'w') as f:
        f.write("\n".join(arff_content))
        
    print(f"Successfully exported feature extraction pipeline to {arff_path} for WEKA evaluation.")

if __name__ == "__main__":
    export_to_arff()
