
import os

def fix_html():
    file_path = os.path.join(os.getcwd(), 'app', 'index.html')
    
    with open(file_path, 'r', encoding='utf-8') as f:
        lines = f.readlines()
        
    # We want to keep lines 1-173 (indices 0-172)
    # Skip lines 174-319 (indices 173-318)
    # Keep lines 320-end (indices 319-end)
    
    # Verify content to be sure
    if '<main class="container">' not in lines[172]: # Line 173
        print(f"Warning: Line 173 content mismatch: {lines[172]}")
        
    if '<section class="panel is-active" data-panel="overview">' not in lines[173]: # Line 174
        print(f"Warning: Line 174 content mismatch: {lines[173]}")
    
    if '<main class="container">' not in lines[318]: # Line 319
        print(f"Warning: Line 319 content mismatch: {lines[318]}")

    if '<section class="panel is-active" data-panel="overview">' not in lines[319]: # Line 320
        print(f"Warning: Line 320 content mismatch: {lines[319]}")

    new_lines = lines[:173] + lines[319:]
    
    with open(file_path, 'w', encoding='utf-8') as f:
        f.writelines(new_lines)
        
    print("Successfully fixed app/index.html")

if __name__ == "__main__":
    fix_html()
