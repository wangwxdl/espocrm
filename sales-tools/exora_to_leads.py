"""Convert an Exora Companies CSV to an EspoCRM Lead import CSV."""
import argparse
import csv

def convert(source, destination):
    mapping = {
        "lastName": "Company", "accountName": "Company",
        "phoneNumber": "Phone", "emailAddress": "Email", "website": "Website",
        "addressCity": "City", "addressStreet": "Address",
        "prospectDistrict": "District", "prospectSourceName": "Sources",
        "prospectSignal": "Signals",
    }
    with open(source, encoding="utf-8-sig", newline="") as input_file:
        reader = csv.DictReader(input_file)
        if "Company" not in (reader.fieldnames or []):
            raise ValueError("An Exora Companies CSV with a Company column is required.")
        seen = set()
        with open(destination, "x", encoding="utf-8-sig", newline="") as output_file:
            writer = csv.DictWriter(output_file, fieldnames=mapping)
            writer.writeheader()
            for row in reader:
                company = (row.get("Company") or "").strip()
                key = "".join(company.split()).casefold()
                if not key or key in seen:
                    continue
                seen.add(key)
                output = {field: (row.get(column) or "").strip() for field, column in mapping.items()}
                output["phoneNumber"] = output["phoneNumber"].removeprefix("'")
                output["prospectSourceName"] = "Exora / " + (output["prospectSourceName"] or "来源待核实")
                output["prospectSignal"] = "待核实。 " + output["prospectSignal"]
                writer.writerow(output)

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input_csv")
    parser.add_argument("output_csv")
    args = parser.parse_args()
    convert(args.input_csv, args.output_csv)
