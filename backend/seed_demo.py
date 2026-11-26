"""
seed_demo.py — Populate the Smart Pharmacy Engine with realistic demo data.

Clears all existing data and loads a fresh, coherent dataset designed to exercise
every feature: CRUD browsing, 2-hop substitute lookups, FEFO dispensing, and
red/yellow/green expiry alerts.

Usage:
    cd smart-pharmacy-engine
    python -m backend.seed_demo
"""

import os
import sys
from datetime import date, timedelta

# Ensure the project root is importable
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from backend.heap_engine import get_expiring_batches, rebuild_heap
from backend.models import (
    Alert,
    Base,
    Batch,
    Ingredient,
    Medication,
    MedicationIngredient,
    SessionLocal,
    engine,
)

TODAY = date.today()


def clear_all(db):
    """Delete all rows in reverse-FK order."""
    db.query(Alert).delete()
    db.query(Batch).delete()
    db.query(MedicationIngredient).delete()
    db.query(Medication).delete()
    db.query(Ingredient).delete()
    db.commit()
    print("  ✓ Cleared all existing data")


def seed(db):
    # ──────────────────────────────────────────────────────────────────────
    # 1. INGREDIENTS  (active pharmaceutical ingredients — graph nodes)
    # ──────────────────────────────────────────────────────────────────────
    ingredients = {}
    for name in [
        "Paracetamol",
        "Ibuprofen",
        "Metformin",
        "Pantoprazole",
        "Fexofenadine",
        "Amoxicillin",
        "Clavulanic Acid",
        "Cetirizine",
        "Azithromycin",
        "Omeprazole",
    ]:
        ing = Ingredient(name=name)
        db.add(ing)
        db.flush()
        ingredients[name] = ing
    print(f"  ✓ {len(ingredients)} ingredients created")

    # ──────────────────────────────────────────────────────────────────────
    # 2. MEDICATIONS  (brand + generic pairs to demonstrate substitutes)
    # ──────────────────────────────────────────────────────────────────────
    med_data = [
        # (name, type, dosage_unit, unit_cost, therapeutic_class)
        # --- Antipyretic / Analgesic (Paracetamol) ---
        ("Dolo 650",                "brand",   "650mg tablet",  30.00, "Antipyretic"),
        ("Crocin Advance",          "brand",   "500mg tablet",  25.00, "Antipyretic"),
        ("Paracetamol 500mg Generic","generic", "500mg tablet",  8.50, "Antipyretic"),
        # --- NSAID (Ibuprofen) ---
        ("Brufen 400",              "brand",   "400mg tablet",  35.00, "NSAID"),
        ("Ibuprofen 400mg Generic", "generic", "400mg tablet",  12.00, "NSAID"),
        # --- Antidiabetic (Metformin) ---
        ("Glycomet 500",            "brand",   "500mg tablet",  45.00, "Antidiabetic"),
        ("Metformin 500mg Generic", "generic", "500mg tablet",  18.50, "Antidiabetic"),
        # --- Antacid / PPI (Pantoprazole) ---
        ("Pan 40",                  "brand",   "40mg tablet", 135.00, "Antacid"),
        ("Pantop 40",               "brand",   "40mg tablet", 110.00, "Antacid"),
        ("Pantoprazole 40mg Generic","generic","40mg tablet",  22.00, "Antacid"),
        # --- PPI (Omeprazole) ---
        ("Omez 20",                 "brand",   "20mg capsule", 85.00, "Antacid"),
        ("Omeprazole 20mg Generic", "generic", "20mg capsule", 15.00, "Antacid"),
        # --- Antihistamine (Fexofenadine) ---
        ("Allegra 120",             "brand",   "120mg tablet",  22.50, "Antihistamine"),
        ("Fexofenadine 120mg Generic","generic","120mg tablet", 10.00, "Antihistamine"),
        # --- Antihistamine (Cetirizine) ---
        ("Zyrtec 10",              "brand",   "10mg tablet",   18.00, "Antihistamine"),
        ("Cetirizine 10mg Generic", "generic", "10mg tablet",   5.00, "Antihistamine"),
        # --- Antibiotic (Amoxicillin) ---
        ("Augmentin 625",          "brand",   "625mg tablet",  220.00, "Antibiotic"),
        ("Amoxicillin 500mg Generic","generic","500mg capsule", 35.00, "Antibiotic"),
        # --- Antibiotic (Azithromycin) ---
        ("Azithral 500",           "brand",   "500mg tablet",  95.00, "Antibiotic"),
        ("Azithromycin 500mg Generic","generic","500mg tablet", 42.00, "Antibiotic"),
    ]

    meds = {}
    for name, mtype, dosage, cost, tclass in med_data:
        med = Medication(
            name=name,
            type=mtype,
            dosage_unit=dosage,
            unit_cost=cost,
            therapeutic_class=tclass,
        )
        db.add(med)
        db.flush()
        meds[name] = med
    print(f"  ✓ {len(meds)} medications created")

    # ──────────────────────────────────────────────────────────────────────
    # 3. MEDICATION ↔ INGREDIENT LINKS  (graph edges with eq scores)
    # ──────────────────────────────────────────────────────────────────────
    link_data = [
        # (med_name, ingredient_name, strength, equivalence_score)
        # Paracetamol family
        ("Dolo 650",                 "Paracetamol", "650mg", 1.000),
        ("Crocin Advance",           "Paracetamol", "500mg", 0.950),
        ("Paracetamol 500mg Generic","Paracetamol", "500mg", 1.000),
        # Ibuprofen family
        ("Brufen 400",               "Ibuprofen",   "400mg", 1.000),
        ("Ibuprofen 400mg Generic",  "Ibuprofen",   "400mg", 1.000),
        # Metformin family
        ("Glycomet 500",             "Metformin",   "500mg", 1.000),
        ("Metformin 500mg Generic",  "Metformin",   "500mg", 1.000),
        # Pantoprazole family
        ("Pan 40",                   "Pantoprazole","40mg",  1.000),
        ("Pantop 40",                "Pantoprazole","40mg",  0.980),
        ("Pantoprazole 40mg Generic","Pantoprazole","40mg",  1.000),
        # Omeprazole family
        ("Omez 20",                  "Omeprazole",  "20mg",  1.000),
        ("Omeprazole 20mg Generic",  "Omeprazole",  "20mg",  1.000),
        # Fexofenadine family
        ("Allegra 120",              "Fexofenadine","120mg", 1.000),
        ("Fexofenadine 120mg Generic","Fexofenadine","120mg",1.000),
        # Cetirizine family
        ("Zyrtec 10",               "Cetirizine",  "10mg",  1.000),
        ("Cetirizine 10mg Generic",  "Cetirizine",  "10mg",  1.000),
        # Amoxicillin family  (Augmentin also has Clavulanic Acid)
        ("Augmentin 625",           "Amoxicillin",      "500mg",  1.000),
        ("Augmentin 625",           "Clavulanic Acid",  "125mg",  1.000),
        ("Amoxicillin 500mg Generic","Amoxicillin",     "500mg",  0.920),
        # Azithromycin family
        ("Azithral 500",            "Azithromycin","500mg", 1.000),
        ("Azithromycin 500mg Generic","Azithromycin","500mg",1.000),
    ]

    for med_name, ing_name, strength, eq_score in link_data:
        db.add(MedicationIngredient(
            medication_id=meds[med_name].id,
            ingredient_id=ingredients[ing_name].id,
            strength=strength,
            equivalence_score=eq_score,
        ))
    db.flush()
    print(f"  ✓ {len(link_data)} ingredient links created")

    # ──────────────────────────────────────────────────────────────────────
    # 4. BATCHES  (stock lots with varied expiry dates for alert testing)
    # ──────────────────────────────────────────────────────────────────────
    batch_data = [
        # (med_name, lot, qty, expiry_offset_days, shelf, storage, status)
        # --- EXPIRED (past due → red alerts) ---
        ("Dolo 650",                "LOT-DL-001",  200, -5,  "A1-01", "Room temp",    "active"),
        ("Pan 40",                  "LOT-PN-001",   50, -2,  "B2-03", "Room temp",    "active"),
        # --- CRITICAL: expiring in ≤3 days (red) ---
        ("Crocin Advance",          "LOT-CR-001",  150,  1,  "A1-02", "Room temp",    "active"),
        ("Glycomet 500",            "LOT-GM-001",   80,  2,  "C1-01", "Room temp",    "active"),
        ("Brufen 400",              "LOT-BF-001",   60,  3,  "A2-01", "Room temp",    "active"),
        # --- WARNING: expiring in 4–7 days (yellow) ---
        ("Allegra 120",             "LOT-AL-001",  100,  5,  "D1-02", "Room temp",    "active"),
        ("Augmentin 625",           "LOT-AG-001",   40,  6,  "E1-01", "Refrigerated", "active"),
        ("Metformin 500mg Generic", "LOT-MF-001",  300,  7,  "C1-02", "Room temp",    "active"),
        # --- HEALTHY: expiring in 8–30 days (green) ---
        ("Paracetamol 500mg Generic","LOT-PC-001", 500, 15,  "A1-03", "Room temp",    "active"),
        ("Ibuprofen 400mg Generic", "LOT-IB-001",  250, 20,  "A2-02", "Room temp",    "active"),
        ("Pantoprazole 40mg Generic","LOT-PZ-001", 180, 22,  "B2-04", "Room temp",    "active"),
        ("Zyrtec 10",              "LOT-ZR-001",  120, 25,  "D1-03", "Room temp",    "active"),
        ("Omez 20",                "LOT-OM-001",   90, 28,  "B1-01", "Room temp",    "active"),
        # --- FAR OUT: expiring in 60–365 days ---
        ("Dolo 650",               "LOT-DL-002",  400, 90,  "A1-01", "Room temp",    "active"),
        ("Azithral 500",           "LOT-AZ-001",   75, 120, "E2-01", "Room temp",    "active"),
        ("Azithromycin 500mg Generic","LOT-AZ-002",200, 180, "E2-02", "Room temp",    "active"),
        ("Fexofenadine 120mg Generic","LOT-FX-001",350, 200, "D1-04", "Room temp",    "active"),
        ("Cetirizine 10mg Generic", "LOT-CT-001",  600, 240, "D2-01", "Room temp",    "active"),
        ("Amoxicillin 500mg Generic","LOT-AM-001", 150, 300, "E1-02", "Refrigerated", "active"),
        ("Omeprazole 20mg Generic", "LOT-OP-001",  220, 330, "B1-02", "Room temp",    "active"),
        ("Pantop 40",              "LOT-PT-001",  100, 365, "B2-05", "Room temp",    "active"),
        # --- CONSUMED batches (for history) ---
        ("Dolo 650",               "LOT-DL-000",    0, -30, "A1-01", "Room temp",    "consumed"),
        ("Crocin Advance",         "LOT-CR-000",    0, -15, "A1-02", "Room temp",    "consumed"),
        # --- QUARANTINED batch (for status filtering) ---
        ("Augmentin 625",          "LOT-AG-000",   20, -1,  "E1-01", "Refrigerated", "quarantined"),
    ]

    for med_name, lot, qty, offset, shelf, storage, status in batch_data:
        db.add(Batch(
            medication_id=meds[med_name].id,
            lot_number=lot,
            quantity=qty,
            expiry_date=TODAY + timedelta(days=offset),
            shelf_location=shelf,
            storage_condition=storage,
            status=status,
        ))
    db.flush()
    print(f"  ✓ {len(batch_data)} batches created")

    # ──────────────────────────────────────────────────────────────────────
    # 5. COMMIT & GENERATE INITIAL HEAP ALERTS
    # ──────────────────────────────────────────────────────────────────────
    db.commit()
    rebuild_heap(db)
    alert_threshold = int(os.getenv("ALERT_THRESHOLD_DAYS", "7"))
    alerts_created = get_expiring_batches(db, threshold_days=alert_threshold)
    print(f"  ✓ {alerts_created} initial expiry alerts generated (threshold={alert_threshold}d)")
    print("\n  ✅ Seed complete!")


def main():
    print("\n🌱 Seeding Smart Pharmacy Engine demo data...\n")
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        clear_all(db)
        seed(db)

        # Print summary
        print(f"\n  📊 Summary:")
        print(f"     Medications:  {db.query(Medication).count()}")
        print(f"     Ingredients:  {db.query(Ingredient).count()}")
        print(f"     Links:        {db.query(MedicationIngredient).count()}")
        print(f"     Batches:      {db.query(Batch).count()}")
        print(f"     Alerts:       {db.query(Alert).count()} (run POST /expiry/check to generate)\n")
    finally:
        db.close()


if __name__ == "__main__":
    main()
