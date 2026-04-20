import ExcelJS from "exceljs";
import { StoreId } from "@/types";

export interface ParseResult {
    data: any[];
    errors: { row: number; col: string; message: string }[];
}

export const parseStoreExcel = async (
    file: File,
    storeId: StoreId
): Promise<ParseResult> => {
    const workbook = new ExcelJS.Workbook();
    const arrayBuffer = await file.arrayBuffer();
    await workbook.xlsx.load(arrayBuffer);

    const worksheet = workbook.getWorksheet(1);
    if (!worksheet) {
        throw new Error("Worksheet not found.");
    }

    const data: any[] = [];
    const errors: { row: number; col: string; message: string }[] = [];

    // Assuming first row is header
    worksheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return; // Skip header

        const rowData: any = {
            date: row.getCell(1).value,
            sales: row.getCell(2).value,
            // Add more based on store requirements
        };

        // Validation
        if (!rowData.date || !(rowData.date instanceof Date)) {
            errors.push({
                row: rowNumber,
                col: "A",
                message: "Invalid date format. (YYYY-MM-DD recommended)"
            });
        }

        if (rowData.sales === null || isNaN(Number(rowData.sales))) {
            errors.push({
                row: rowNumber,
                col: "B",
                message: "Revenue must be a number."
            });
        }

        if (errors.length === 0) {
            data.push({
                ...rowData,
                storeId,
                sales: Number(rowData.sales),
                updatedAt: new Date()
            });
        }
    });

    return { data, errors };
};

export const exportToExcel = async (allData: Record<StoreId, any[]>) => {
    const workbook = new ExcelJS.Workbook();

    const storeNames: Record<StoreId, string> = {
        hotel: "Hotel",
        gukbap: "Gukbap",
        lounge6: "Lounge 6",
        loungeb1: "Lounge B1"
    };

    for (const [storeId, data] of Object.entries(allData)) {
        const sheet = workbook.addWorksheet(storeNames[storeId as StoreId]);
        sheet.columns = [
            { header: 'Date', key: 'date', width: 15 },
            { header: 'Revenue', key: 'sales', width: 15 },
            { header: 'Memo', key: 'memo', width: 30 }
        ];

        data.forEach(item => {
            sheet.addRow({
                date: item.date instanceof Date ? item.date.toISOString().split('T')[0] : item.date,
                sales: item.sales,
                memo: item.details?.memo || ""
            });
        });

        // Formatting
        sheet.getRow(1).font = { bold: true };
        sheet.getRow(1).fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFE2E8F0' }
        };
    }

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = window.URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `Business_Integrated_Revenue_${new Date().toISOString().split('T')[0]}.xlsx`;
    anchor.click();
    window.URL.revokeObjectURL(url);
};
