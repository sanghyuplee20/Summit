import pandas as pd
import json
import argparse

def excel_to_json(excel_path, json_path):
    try:
        df = pd.read_excel(excel_path)
        data = df.to_dict(orient='records')
        
        with open(json_path, 'w', encoding='utf-8') as json_file:
            json.dump(data, json_file, indent=4)
        
        print(f"Successfully converted '{excel_path}' to '{json_path}'")
    except Exception as e:
        print(f"Error: {str(e)}")

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Convert an Excel file to JSON.")
    parser.add_argument("excel_path", type=str, help="Path to the input Excel file.")
    parser.add_argument("json_path", type=str, help="Path to the output JSON file.")
    
    args = parser.parse_args()
    
    excel_to_json(args.excel_path, args.json_path)
