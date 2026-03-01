from fpdf import FPDF
import os

class HospitalForm(FPDF):
    def header(self):
        self.set_font('helvetica', 'B', 20)
        self.cell(0, 10, 'CITY GENERAL HOSPITAL - PATIENT INTAKE FORM', align='C', ln=True)
        self.ln(10)

def generate_pdf(output_path):
    pdf = HospitalForm()
    pdf.add_page()
    pdf.set_font('helvetica', '', 12)
    
    # Patient Info
    pdf.set_fill_color(240, 240, 240)
    pdf.cell(0, 10, 'PATIENT INFORMATION', ln=True, fill=True)
    pdf.ln(5)
    
    fields = [
        "Full Name: ___________________________________  Date of Birth: ___________",
        "Phone: ____________________  Email: ____________________________________",
        "Address: _______________________________________________________________",
        "Emergency Contact: __________________________  Phone: ___________________"
    ]
    
    for field in fields:
        pdf.cell(0, 10, field, ln=True)
    
    pdf.ln(10)
    
    # Medical History
    pdf.cell(0, 10, 'MEDICAL HISTORY & SYMPTOMS', ln=True, fill=True)
    pdf.ln(5)
    
    symptoms = [
        "[ ] Fever", "[ ] Cough", "[ ] Shortness of breath", 
        "[ ] Fatigue", "[ ] Body aches", "[ ] Loss of taste/smell"
    ]
    
    for symptom in symptoms:
        pdf.cell(0, 8, symptom, ln=True)
        
    pdf.ln(10)
    pdf.cell(0, 10, 'Description of Symptoms:', ln=True)
    pdf.rect(10, pdf.get_y(), 190, 40)
    pdf.ln(45)
    
    # Signature
    pdf.cell(0, 10, 'Patient Signature: ___________________________  Date: _______________', ln=True)
    
    try:
        pdf.output(output_path)
        print(f"✅ Success: PDF generated at {output_path}")
    except Exception as e:
        print(f"❌ Error: {str(e)}")

if __name__ == "__main__":
    # Attempting to save to E drive as requested
    e_path = "E:\\Hospital_Test_Form.pdf"
    # Fallback if E drive is not available
    fallback_path = "C:\\Users\\muham\\Desktop\\Hospital_Test_Form.pdf"
    
    if os.path.exists("E:\\"):
        generate_pdf(e_path)
    else:
        print("⚠️ E: Drive not found. Saving to Desktop...")
        generate_pdf(fallback_path)
