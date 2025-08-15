import pandas as pd
import argparse

def cut_csv(input_file, output_file, num_rows=100):
    '''
    Cuts a CSV file to the first N rows for testing purposes

    Args:
        input_file (str): The path to the input CSV file.
        output_file (str): The path to the output CSV file.
        num_rows (int): The number of rows to keep (default: 100).
    '''
    # Read the CSV file
    df = pd.read_csv(input_file)
    # Keep only the first 'num_rows' rows
    df_cut = df.head(num_rows)
    # Write the resulting DataFrame to a new CSV file
    df_cut.to_csv(output_file, index=False)
    print(f"Created {output_file} with the first {num_rows} rows.")

if __name__ == "__main__":    
    cut_csv("companies.csv", "final.csv", 140)