import os
from fpdf import FPDF

def create_carbon_pdf(output_path):
    print(f"Creating carbon report at {output_path}...")
    try:
        pdf = FPDF()
        pdf.add_page()
        
        # Header
        pdf.set_fill_color(0, 0, 0)
        pdf.rect(0, 0, 210, 40, 'F')
        pdf.set_text_color(0, 255, 178)
        pdf.set_font("helvetica", 'B', 24)
        pdf.cell(0, 20, "CARBON NEURAL ASSET", ln=True, align='C')
        pdf.set_font("helvetica", 'I', 10)
        pdf.cell(0, 10, "ENCRYPTED SYSTEM FILE | AGENTIC SELF-HEALING CORE", ln=True, align='C')
        
        pdf.ln(20)
        pdf.set_text_color(30, 30, 30)
        pdf.set_font("helvetica", 'B', 16)
        pdf.cell(0, 10, "MISSION STATUS: ACTIVE", ln=True)
        pdf.set_font("helvetica", '', 11)
        pdf.multi_cell(0, 7, (
            "This file serves as a tactical placeholder for the CARBON mission parameters. "
            "The ATLAS-DS Agent is currently monitoring all neural pathways. "
            "Self-healing protocols are synchronized with the Mission Core."
        ))
        
        pdf.ln(10)
        pdf.set_fill_color(240, 240, 240)
        pdf.cell(190, 10, "  AGENT CAPABILITIES LOG:", border=1, fill=True, ln=True)
        capabilities = [
            "[-] Autonomous Target Detection (3-Tier Heuristic Engine)",
            "[-] Flattened Data Stream Recovery (Self-Healing)",
            "[-] Dynamic UI Schema Generation (Groq-Llama3)",
            "[-] Senior Data Scientist Level Reporting (XAI)",
            "[-] Real-time Visual Integrity Monitoring"
        ]
        pdf.set_font("helvetica", '', 10)
        for cap in capabilities:
            pdf.cell(190, 8, f"  {cap}", border='LR', ln=True)
        pdf.cell(190, 1, "", border='T', ln=True)

        pdf.output(output_path)
        print(f"✅ Successfully created {output_path}")
        return True
    except Exception as e:
        print(f"❌ Failed to create PDF at {output_path}: {e}")
        return False

if __name__ == "__main__":
    target_path = r"E:\carbon.pdf"
    # Check if E: exists, otherwise use Desktop as fallback
    if not os.path.exists("E:\\"):
        print("E: drive not found. Falling back to project root.")
        target_path = "carbon.pdf"
        
    create_carbon_pdf(target_path)
