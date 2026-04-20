import * as XLSX from "xlsx";

export interface GukbapSalesRow {
    date: Date;
    dateStr: string;
    sales: number;
    details: {
        orderCount: number;
        grossSales: number;
        discountAmount: number;
        vat: number;
        netSales: number;
        cancelCount: number;
        cancelAmount: number;
        channelFee: number;
        source: "excel";
    };
}

function parseKoreanDate(label: string, year: number): Date | null {
    const match = String(label).match(/(\d+)월(\d+)일/);
    if (!match) return null;
    const month = parseInt(match[1]) - 1;
    const day = parseInt(match[2]);
    return new Date(year, month, day);
}

export function parseGukbapExcel(file: File): Promise<GukbapSalesRow[]> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const data = new Uint8Array(e.target!.result as ArrayBuffer);
                const wb = XLSX.read(data, { type: "array" });
                const ws = wb.Sheets[wb.SheetNames[0]];
                const rows: any[][] = XLSX.utils.sheet_to_json(ws, { header: 1 });

                // Try to parse year from filename (format: YYYYMMDD...)
                let year = new Date().getFullYear();
                const nameMatch = file.name.match(/(\d{4})\d{4}/);
                if (nameMatch) year = parseInt(nameMatch[1]);

                const results: GukbapSalesRow[] = [];

                for (let i = 3; i < rows.length; i++) {
                    const row = rows[i];
                    if (!row || row[0] !== "일자") continue;

                    const date = parseKoreanDate(row[1], year);
                    if (!date) continue;

                    const dateStr = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

                    results.push({
                        date,
                        dateStr,
                        sales: Number(row[4]) || 0,
                        details: {
                            orderCount: Number(row[3]) || 0,
                            grossSales: Number(row[10]) || 0,
                            discountAmount: Number(row[11]) || 0,
                            vat: Number(row[6]) || 0,
                            netSales: Number(row[8]) || 0,
                            cancelCount: Number(row[16]) || 0,
                            cancelAmount: Number(row[17]) || 0,
                            channelFee: Number(row[13]) || 0,
                            source: "excel",
                        },
                    });
                }

                results.sort((a, b) => a.date.getTime() - b.date.getTime());
                resolve(results);
            } catch (err) {
                reject(err);
            }
        };
        reader.onerror = reject;
        reader.readAsArrayBuffer(file);
    });
}
