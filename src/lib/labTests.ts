/**
 * Lab test catalogue: names, default prices and the reading rows printed on each report.
 * Prices are defaults only — they can be changed on every report and bill.
 * Reference ranges and methods follow the lab's printed reports; edit them here to change
 * them for new reports (saved reports keep the values they were created with).
 */

import type { Gender } from "@/lib/medicines";

export type LabParam = {
  name: string;
  section?: string;
  unit?: string;
  /** Reference interval as printed. `refF` overrides it for female patients. */
  ref?: string;
  refF?: string;
  /** Numeric normal range used to flag High/Low readings (null = no bound). */
  range?: [number | null, number | null];
  rangeF?: [number | null, number | null];
  method?: string;
  /** Suggested values offered in a dropdown; free text is still allowed. */
  options?: string[];
  /** Pre-filled value for qualitative rows that are usually normal. */
  default?: string;
};

export type LabTestDef = {
  code: string;
  shortName: string;
  fullName: string;
  price: number;
  department: string;
  sampleType: string;
  params: LabParam[];
  comments?: string[];
};

export type LabPackageDef = { code: string; name: string; price: number; tests: string[]; note?: string };

const NEG = ["Negative", "Positive"];
const NIL = ["Nil", "Trace", "+", "++", "+++"];
const TITRES = ["1:20", "1:40", "1:80", "1:160", "1:320"];

const CLIA = "Chemiluminescence Immunoassay (CLIA)";

export const LAB_TESTS: LabTestDef[] = [
  {
    code: "CBP",
    shortName: "CBP",
    fullName: "Complete Blood Picture",
    price: 300,
    department: "Haematology",
    sampleType: "WB-EDTA",
    params: [
      { name: "Haemoglobin", unit: "g/dL", ref: "13.0-17.0", refF: "12.0-15.0", range: [13, 17], rangeF: [12, 15], method: "Cyanide-free SLS" },
      { name: "Total RBC Count", unit: "million/cumm", ref: "4.5-5.5", refF: "3.8-4.8", range: [4.5, 5.5], rangeF: [3.8, 4.8], method: "Impedance" },
      { name: "PCV / Haematocrit", unit: "%", ref: "40-50", refF: "36-46", range: [40, 50], rangeF: [36, 46], method: "Calculated" },
      { name: "MCV", unit: "fL", ref: "83-101", range: [83, 101], method: "Calculated" },
      { name: "MCH", unit: "pg", ref: "27-32", range: [27, 32], method: "Calculated" },
      { name: "MCHC", unit: "g/dL", ref: "31.5-34.5", range: [31.5, 34.5], method: "Calculated" },
      { name: "RDW-CV", unit: "%", ref: "11.6-14.0", range: [11.6, 14], method: "Calculated" },
      { name: "Total WBC Count", unit: "cells/cumm", ref: "4000-11000", range: [4000, 11000], method: "Impedance" },
      { section: "Differential Count", name: "Neutrophils", unit: "%", ref: "40-80", range: [40, 80] },
      { section: "Differential Count", name: "Lymphocytes", unit: "%", ref: "20-40", range: [20, 40] },
      { section: "Differential Count", name: "Eosinophils", unit: "%", ref: "1-6", range: [1, 6] },
      { section: "Differential Count", name: "Monocytes", unit: "%", ref: "2-10", range: [2, 10] },
      { section: "Differential Count", name: "Basophils", unit: "%", ref: "0-2", range: [0, 2] },
      { section: "Platelets", name: "Platelet Count", unit: "lakhs/cumm", ref: "1.5-4.1", range: [1.5, 4.1], method: "Impedance" },
      { section: "Peripheral Smear", name: "RBC Morphology", default: "Normocytic normochromic" },
      { section: "Peripheral Smear", name: "WBC Morphology", default: "Within normal limits" },
      { section: "Peripheral Smear", name: "Platelets on Smear", default: "Adequate" },
    ],
  },
  {
    code: "LFT",
    shortName: "LFT",
    fullName: "Liver Function Test",
    price: 600,
    department: "Biochemistry",
    sampleType: "Serum",
    params: [
      { name: "Total Bilirubin", unit: "mg/dL", ref: "0.3-1.2", range: [0.3, 1.2], method: "Dichlorophenyl Diazonium Tetrafluoroborate" },
      { name: "Conjugated Bilirubin", unit: "mg/dL", ref: "<0.2", range: [null, 0.2], method: "Dichlorophenyl Diazonium Tetrafluoroborate" },
      { name: "Unconjugated Bilirubin", unit: "mg/dL", ref: "<1.0", range: [null, 1], method: "Calculation" },
      { name: "SGPT / ALT", unit: "U/L", ref: "0-50", range: [0, 50], method: "IFCC without P-5-P" },
      { name: "AST / SGOT", unit: "U/L", ref: "0-50", range: [0, 50], method: "IFCC without P-5-P" },
      { name: "Alkaline Phosphatase", unit: "U/L", ref: "43-115", range: [43, 115], method: "Kinetic PNPP-AMP" },
      { name: "Total Protein (TP)", unit: "g/dL", ref: "6.00-8.00", range: [6, 8], method: "Biuret" },
      { name: "Albumin", unit: "g/dL", ref: "3.5-5.2", range: [3.5, 5.2], method: "Bromocresol Green (BCG)" },
      { name: "Globulin", unit: "g/dL", ref: "1.8-3.6", range: [1.8, 3.6], method: "Calculation" },
      { name: "Albumin / Globulin (A/G) Ratio", ref: "1.0-2.1", range: [1, 2.1], method: "Calculation" },
      { name: "Gamma-Glutamyl Transferase (GGT)", unit: "U/L", ref: "0-55", range: [0, 55], method: "UV-Kinetic" },
    ],
    comments: [
      "Liver function test aids in the diagnosis of various pre hepatic, hepatic and post hepatic causes of dysfunction like hemolytic anemias, viral and alcoholic hepatitis and cholestasis of obstructive causes.",
      "The test encompasses hepatic excretory, synthetic function and also hepatic parenchymal cell damage.",
      "LFT helps in evaluating severity, monitoring therapy and assessing prognosis of liver disease and dysfunction.",
    ],
  },
  {
    code: "CUE",
    shortName: "CUE",
    fullName: "Complete Urine Examination",
    price: 200,
    department: "Clinical Pathology",
    sampleType: "Urine",
    params: [
      { section: "Macroscopic Examination", name: "Colour", ref: "Pale Yellow", method: "Physical Examination", default: "Pale yellow", options: ["Pale yellow", "Yellow", "Dark yellow", "Amber", "Red"] },
      { section: "Macroscopic Examination", name: "Appearance", ref: "Clear", method: "Physical Examination", default: "Clear", options: ["Clear", "Slightly Hazy", "Hazy", "Turbid"] },
      { section: "Chemical Examination", name: "Reaction/pH", ref: "5.0-8.0", method: "Indicator", default: "Acidic (5.5)", options: ["Acidic (5.0)", "Acidic (5.5)", "Acidic (6.0)", "Neutral (7.0)", "Alkaline (8.0)"] },
      { section: "Chemical Examination", name: "Specific Gravity", ref: "1.003-1.030", range: [1.003, 1.03], method: "Ion-Exchange", default: "1.010" },
      { section: "Chemical Examination", name: "Protein", ref: "Nil-Trace", method: "Protein error of Indicator", default: "Nil", options: NIL },
      { section: "Chemical Examination", name: "Glucose", ref: "Nil", method: "GOD-POD", default: "Nil", options: NIL },
      { section: "Chemical Examination", name: "Blood", ref: "Absent", default: "Absent", options: ["Absent", "Present"] },
      { section: "Chemical Examination", name: "Ketones", ref: "Negative", method: "Nitroprusside reaction", default: "Negative", options: NEG },
      { section: "Chemical Examination", name: "Bilirubin", ref: "Negative", method: "Diazonium method", default: "Negative", options: NEG },
      { section: "Chemical Examination", name: "Nitrites", ref: "Negative", method: "Diazonium method", default: "Negative", options: NEG },
      { section: "Chemical Examination", name: "Urobilinogen", ref: "NA", method: "Modified Ehrlich reaction", default: "Normal", options: ["Normal", "Increased"] },
      { section: "Chemical Examination", name: "Leukocytes", ref: "Negative", method: "Diazonium method", default: "Negative", options: NEG },
      { section: "Microscopic Examination", name: "Pus Cells", unit: "Cells / HPF", ref: "0-5", default: "2-3" },
      { section: "Microscopic Examination", name: "Epithelial Cells", unit: "Cells / HPF", ref: "0-5", default: "1-2" },
      { section: "Microscopic Examination", name: "RBC (Erythrocytes, Urine)", unit: "/HPF", ref: "Nil", default: "Nil" },
      { section: "Microscopic Examination", name: "Casts", ref: "Nil", default: "Nil" },
      { section: "Microscopic Examination", name: "Crystals", ref: "Nil", default: "Nil" },
      { section: "Microscopic Examination", name: "Others", default: "Nil" },
    ],
    comments: ["Method: Reagent Strip Method, Microscopy.", "Kindly correlate clinically."],
  },
  {
    code: "FBS",
    shortName: "FBS",
    fullName: "Fasting Blood Sugar",
    price: 100,
    department: "Biochemistry",
    sampleType: "Fluoride Plasma",
    params: [
      {
        name: "Fasting Plasma Glucose",
        unit: "mg/dL",
        ref: "Normal : 70-100\nImpaired Fasting Glucose : 101-125\nDiabetes : >/=126",
        range: [70, 100],
        method: "Hexokinase",
      },
    ],
    comments: ["ADA Guidelines (2019) are adopted for the evaluation of Diabetic Status."],
  },
  {
    code: "PLBS",
    shortName: "PLBS",
    fullName: "Post Lunch Blood Sugar",
    price: 100,
    department: "Biochemistry",
    sampleType: "Fluoride Plasma",
    params: [
      {
        name: "2 hrs Post Lunch Plasma Glucose",
        unit: "mg/dL",
        ref: "Normal : 80-140\nImpaired Glucose : 141-199\nDiabetes : >199",
        range: [80, 140],
        method: "Hexokinase",
      },
    ],
    comments: [
      "Detect high blood glucose (hyperglycemia) and low blood glucose (hypoglycemia). To screen for diabetes, to diagnose diabetes, prediabetes and gestational diabetes and to monitor glucose levels in people diagnosed with diabetes.",
      "Reference: American Diabetes Association. Standards of Medical Care in Diabetes-2018.",
    ],
  },
  {
    code: "RFT",
    shortName: "RFT",
    fullName: "Renal Function Test",
    // No price was given for RFT; 600 is a placeholder — change it here or on the report.
    price: 600,
    department: "Biochemistry",
    sampleType: "Serum",
    params: [
      { name: "Creatinine", unit: "mg/dL", ref: "0.67-1.17", refF: "0.51-0.95", range: [0.67, 1.17], rangeF: [0.51, 0.95], method: "Jaffe Kinetic" },
      { name: "Urea", unit: "mg/dL", ref: "17-43", range: [17, 43], method: "Glutamate-dehydrogenase (GLDH) Kinetic Assay" },
      { name: "Uric Acid", unit: "mg/dL", ref: "3.6-8.2", refF: "2.3-6.1", range: [3.6, 8.2], rangeF: [2.3, 6.1], method: "Uricase-Peroxidase" },
      { name: "Blood Urea Nitrogen", unit: "mg/dL", ref: "8-20", range: [8, 20], method: "Calculation" },
      { name: "BUN / Creatinine Ratio", unit: "Ratio", ref: "7-18", range: [7, 18], method: "Calculation" },
      { name: "Sodium", unit: "mmol/L", ref: "136-146", range: [136, 146], method: "Indirect ISE" },
      { name: "Potassium", unit: "mmol/L", ref: "3.5-5.1", range: [3.5, 5.1], method: "Indirect ISE" },
      { name: "Chloride", unit: "mmol/L", ref: "101-109", range: [101, 109], method: "Indirect ISE" },
    ],
    comments: ["Kindly correlate clinically."],
  },
  {
    code: "LIPID",
    shortName: "Lipid Profile",
    fullName: "Lipid Profile",
    price: 600,
    department: "Biochemistry",
    sampleType: "Serum",
    params: [
      { name: "Total Cholesterol", unit: "mg/dL", ref: "Desirable : < 200\nBorderline High : 200-239\nHigh : > 239", range: [null, 200], method: "CHOD-POD" },
      { name: "Triglycerides", unit: "mg/dL", ref: "Desirable : < 150\nBorderline : 150-199\nHigh : 200-499\nVery High : > 500", range: [null, 150], method: "Glycerol Phosphate Oxidase (GPO), Peroxidase (POD)" },
      { name: "HDL Cholesterol", unit: "mg/dL", ref: "Desirable : > 60\nOptimal : 40-59\nUndesirable : < 40", range: [40, null], method: "Enzymatic Immunoinhibition" },
      { name: "LDL Cholesterol", unit: "mg/dL", ref: "Optimal : < 100\nNear Optimal : 100-129\nBorderline High : 130-159\nHigh : 160-189\nVery High : > 190", range: [null, 130], method: "Calculation" },
      { name: "VLDL", unit: "mg/dL", ref: "<30", range: [null, 30], method: "Calculation" },
      { name: "Total Cholesterol / HDL Cholesterol Ratio", ref: "Low Risk : 3.3-4.4\nAverage Risk : 4.5-7.1\nModerate Risk : 7.2-11.0", range: [null, 4.4], method: "Calculation" },
      { name: "LDL / HDL Cholesterol Ratio", ref: "Desirable : 0.5-3.0\nBorderline Risk : 3.0-6.0\nHigh Risk : > 6.0", range: [null, 3], method: "Calculation" },
    ],
    comments: [
      "Lipid profile is a panel of blood tests that serves as an initial broad medical screening tool for abnormalities in lipids. The results can identify certain genetic diseases and can determine approximate risks for cardiovascular disease, certain forms of pancreatitis and other diseases.",
    ],
  },
  {
    code: "VITD",
    shortName: "Vitamin D",
    fullName: "25-OH Vitamin D",
    price: 1500,
    department: "Biochemistry",
    sampleType: "Serum",
    params: [
      {
        name: "Vitamin D (25 Hydroxy) - Total",
        unit: "ng/mL",
        ref: "Deficiency : < 20\nInsufficiency : 20-29\nSufficiency : 30-100\nToxicity : > 100",
        range: [30, 100],
        method: CLIA,
      },
    ],
    comments: [
      "Vitamin D is a steroid hormone involved in the intestinal absorption of calcium and regulation of calcium homeostasis.",
      "Vitamin D deficiency can result from inadequate exposure to sunlight, inadequate dietary intake, decreased absorption, abnormal metabolism or Vitamin D resistance.",
      "25-OH Vitamin D levels reflect the storage level in the body and correlate with the clinical symptoms of Vitamin D deficiency.",
    ],
  },
  {
    code: "B12",
    shortName: "Vitamin B12",
    fullName: "Vitamin B12",
    price: 1500,
    department: "Biochemistry",
    sampleType: "Serum",
    params: [{ name: "Vitamin - B12", unit: "pg/mL", ref: "180-914", range: [180, 914], method: CLIA }],
    comments: [
      "Vitamin B-12 is essential in DNA synthesis, Haematopoiesis and CNS integrity.",
      "Serum levels of B12 are used to investigate cases of Macrocytic anaemia, Megaloblastic anaemias, diagnosis of CNS disorders, evaluation of alcoholism and malabsorption syndromes.",
    ],
  },
  {
    code: "HBA1C",
    shortName: "HbA1c",
    fullName: "Glycated Haemoglobin",
    price: 600,
    department: "Biochemistry",
    sampleType: "WB-EDTA",
    params: [
      {
        name: "Glycosylated Haemoglobin",
        unit: "%",
        ref: "Non Diabetic : < 5.6\nPre-Diabetic Range : 5.7-6.4\nDiabetic Range : > 6.5",
        range: [null, 5.6],
        method: "High-performance liquid chromatography (HPLC)",
      },
      { name: "Estimated Average Glucose", unit: "mg/dL", ref: "70-140", range: [70, 140], method: "Calculated" },
    ],
    comments: [
      "Glycosylated hemoglobin is proportional to mean plasma glucose level during previous 6-12 weeks.",
      "Values may not be comparable with different methodologies and even different laboratories using the same methodology.",
      "Perform A1c at least twice annually in Diabetes patients to ascertain meeting of goals.",
      "Perform A1c test quarterly in Diabetes patients whose therapy has changed and who are not meeting goals.",
      "Recommended goal of A1c is < 7%. ADA Guidelines 2019.",
    ],
  },
  {
    code: "TFT",
    shortName: "TFT",
    fullName: "Thyroid Function Test",
    price: 600,
    department: "Biochemistry",
    sampleType: "Serum",
    params: [
      { name: "Total T3", unit: "ng/dL", ref: "87-178", range: [87, 178], method: CLIA },
      { name: "Total T4", unit: "µg/dL", ref: "4.82-15.20", range: [4.82, 15.2], method: CLIA },
      { name: "TSH - Ultrasensitive", unit: "µIU/mL", ref: "0.34-5.60", range: [0.34, 5.6], method: CLIA },
    ],
    comments: [
      "Patient preparation is particularly important for hormone studies, results of which may be markedly affected by many factors such as stress, position, fasting state, time of the day, preceding diet and drug therapy.",
      "TSH levels are increased in primary hypothyroidism, insufficient thyroid hormone replacement therapy and Hashimoto's thyroiditis; decreased levels may be seen in Graves' disease, toxic multinodular goitre, thyroiditis and excessive thyroid hormone replacement.",
    ],
  },
  {
    code: "MP",
    shortName: "MP",
    fullName: "Malaria Parasite Test",
    price: 500,
    department: "Haematology",
    sampleType: "WB-EDTA",
    params: [
      { name: "Plasmodium falciparum", ref: "Negative", default: "Negative", options: NEG, method: "Rapid card test" },
      { name: "Plasmodium vivax", ref: "Negative", default: "Negative", options: NEG, method: "Rapid card test" },
    ],
    comments: [
      "Positive test result indicates the infestation of Malarial parasite.",
      "This is only a screening test. The results are to be interpreted within epidemiological, clinical & therapeutic context.",
      "Even after successful antimalarial therapy the clearance of parasite may take longer and the test may remain positive. In such cases, the test should be repeated after 5 to 10 days of start of treatment.",
    ],
  },
  {
    code: "WIDAL",
    shortName: "Widal",
    fullName: "Widal Test",
    price: 400,
    department: "Serology",
    sampleType: "Serum",
    params: [
      { name: "Salmonella typhi O", ref: "Significant : >=1:80\nInsignificant : <1:80", default: "1:20", options: TITRES, method: "Slide agglutination" },
      { name: "Salmonella typhi H", ref: "Significant : >=1:80\nInsignificant : <1:80", default: "1:20", options: TITRES, method: "Slide agglutination" },
      { name: "Salmonella paratyphi AH", ref: "Significant : >=1:80\nInsignificant : <1:80", default: "1:20", options: TITRES, method: "Slide agglutination" },
      { name: "Salmonella paratyphi BH", ref: "Significant : >=1:80\nInsignificant : <1:80", default: "1:20", options: TITRES, method: "Slide agglutination" },
    ],
    comments: [
      "The Widal test is applied for the diagnosis of enteric fever that includes typhoid and paratyphoid caused by Salmonella typhi and Salmonella paratyphi respectively. The slide agglutination test is used as a primary screening procedure.",
      "Agglutinins usually appear at the end of the first week of infection and increase steadily till the third / fourth week. A positive Widal test may occur because of typhoid vaccination, past typhoid infection or certain autoimmune diseases. The test may be falsely negative in enteric fever treated with antibiotics in the early stages.",
    ],
  },
  {
    code: "CRP",
    shortName: "CRP",
    fullName: "C-Reactive Protein",
    price: 500,
    department: "Biochemistry",
    sampleType: "Serum",
    params: [{ name: "C - Reactive Protein", unit: "mg/L", ref: "<5", range: [null, 5], method: "Immunoturbidimetry" }],
    comments: [
      "In many cases the changes in plasma CRP level precede changes in the clinical symptoms.",
      "The degree of elevation of CRP reflects the mass or activity of the inflamed tissue and in acute inflammation or infection correlates well with disease activity.",
      "Because the increase is non-specific, it cannot be interpreted without a complete clinical history, and even then, only by comparison with previous values.",
      "A persistently raised CRP level generally indicates that therapy is ineffective.",
    ],
  },
  {
    code: "SCR",
    shortName: "Serum Creatinine",
    fullName: "Serum Creatinine",
    price: 300,
    department: "Biochemistry",
    sampleType: "Serum",
    params: [
      { name: "Creatinine", unit: "mg/dL", ref: "0.67-1.17", refF: "0.51-0.95", range: [0.67, 1.17], rangeF: [0.51, 0.95], method: "Jaffe Kinetic" },
    ],
  },
  {
    code: "ELEC",
    shortName: "Serum Electrolytes",
    fullName: "Serum Electrolytes",
    price: 600,
    department: "Biochemistry",
    sampleType: "Serum",
    params: [
      { name: "Sodium", unit: "mmol/L", ref: "136-146", range: [136, 146], method: "Indirect ISE" },
      { name: "Potassium", unit: "mmol/L", ref: "3.5-5.1", range: [3.5, 5.1], method: "Indirect ISE" },
      { name: "Chloride", unit: "mmol/L", ref: "101-109", range: [101, 109], method: "Indirect ISE" },
    ],
  },
  {
    code: "DENGUE",
    shortName: "Dengue",
    fullName: "Dengue NS1 Antigen, IgM & IgG (Rapid)",
    price: 2000,
    department: "Serology",
    sampleType: "Serum",
    params: [
      { name: "Dengue NS1 Antigen", ref: "Negative", default: "Negative", options: NEG, method: "Immunochromatography" },
      { name: "Dengue IgM Antibodies", ref: "Negative", default: "Negative", options: NEG, method: "Immunochromatography" },
      { name: "Dengue IgG Antibodies", ref: "Negative", default: "Negative", options: NEG, method: "Immunochromatography" },
    ],
    comments: [
      "This test should not be used as the sole criterion for the confirmation of Dengue infection and should be used in conjunction with other laboratory results.",
      "Results of this screening test must be confirmed by ELISA method.",
    ],
  },
];

export const LAB_PACKAGES: LabPackageDef[] = [
  {
    code: "CHC",
    name: "Complete Health Checkup",
    price: 4000,
    tests: ["CBP", "CUE", "LFT", "FBS", "RFT", "LIPID", "VITD", "B12", "HBA1C", "TFT"],
  },
  {
    code: "FEVER",
    name: "Fever Profile",
    // No package price was given; defaults to the sum of its tests (300+500+500+400+200).
    price: 1900,
    tests: ["CBP", "CRP", "MP", "WIDAL", "CUE"],
  },
];

export const testByCode = new Map(LAB_TESTS.map((t) => [t.code, t]));

// --- Saved report shapes (mirror backend/app/schemas.py) ---------------------------------

export type LabResult = {
  section?: string | null;
  name: string;
  value: string;
  unit?: string | null;
  reference?: string | null;
  method?: string | null;
  flag?: "H" | "L" | null;
};

export type LabTest = {
  code: string;
  shortName: string;
  fullName: string;
  department?: string | null;
  sampleType?: string | null;
  results: LabResult[];
  comments: string[];
};

export type LabCharge = { name: string; amount: number };

export type LabReportInput = {
  patientName: string;
  patientAge?: number | null;
  patientGender?: Gender | null;
  patientPhone?: string | null;
  doctorName?: string | null;
  collectedAt?: string | null;
  tests: LabTest[];
  charges: LabCharge[];
};

export type LabReport = Required<LabReportInput> & {
  id: number;
  total: number;
  createdAt: string;
  updatedAt: string;
};

/** Name of the bill/charge line for a single test, e.g. "CBP - Complete Blood Picture". */
export const testChargeName = (t: { shortName: string; fullName: string }) =>
  t.shortName && t.shortName !== t.fullName ? `${t.shortName} - ${t.fullName}` : t.fullName;

export const formatReportNo =(id: number) => `LR-${String(id).padStart(5, "0")}`;

/** Blank result rows for a test, with this patient's reference ranges. */
export function blankResults(def: LabTestDef, gender: Gender | null | undefined): LabResult[] {
  return def.params.map((p) => ({
    section: p.section ?? null,
    name: p.name,
    value: p.default ?? "",
    unit: p.unit ?? null,
    reference: (gender === "F" && p.refF) || p.ref || null,
    method: p.method ?? null,
    flag: null,
  }));
}

/** High/Low flag for a numeric reading against the catalogue range (null when in range or non-numeric). */
export function flagFor(
  def: LabTestDef | undefined,
  paramName: string,
  value: string,
  gender: Gender | null | undefined,
): "H" | "L" | null {
  const p = def?.params.find((x) => x.name === paramName);
  const range = (gender === "F" && p?.rangeF) || p?.range;
  if (!range || !/^\s*-?\d+(\.\d+)?\s*$/.test(value)) return null;
  const n = Number(value);
  if (range[0] != null && n < range[0]) return "L";
  if (range[1] != null && n > range[1]) return "H";
  return null;
}

export const genderLabel = (g: Gender | null | undefined) =>
  g === "M" ? "Male" : g === "F" ? "Female" : g === "O" ? "Other" : "";
