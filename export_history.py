import os
import zipfile
from datetime import datetime

def export_agent_history():
    brain_dir = r"C:\Users\muham\.gemini\antigravity\brain"
    desktop = os.path.join(os.environ['USERPROFILE'], 'Desktop')
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    output_filename = f"Agent_History_Backup_{timestamp}.zip"
    output_path = os.path.join(desktop, output_filename)

    print(f"Starting History Export...")
    print(f"Source: {brain_dir}")
    print(f"Target: {output_path}")

    if not os.path.exists(brain_dir):
        print(f"Error: Brain directory not found at {brain_dir}")
        return

    file_count = 0
    try:
        with zipfile.ZipFile(output_path, 'w', zipfile.ZIP_DEFLATED) as zipf:
            for root, dirs, files in os.walk(brain_dir):
                for file in files:
                    # Only backup markdown artifacts and metadata
                    if file.endswith('.md') or file.endswith('.json'):
                        file_path = os.path.join(root, file)
                        # Create a relative path for the zip to keep it clean
                        arcname = os.path.relpath(file_path, brain_dir)
                        zipf.write(file_path, arcname)
                        file_count += 1
        
        print(f"\nSUCCESS!")
        print(f"Exported {file_count} files to: {output_path}")
        print(f"You can now keep this zip file as a permanent record of all agent work.")
    
    except Exception as e:
        print(f"CRITICAL ERROR during export: {str(e)}")

if __name__ == "__main__":
    export_agent_history()
