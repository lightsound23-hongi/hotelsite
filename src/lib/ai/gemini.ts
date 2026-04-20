export const analyzeSalesWithAI = async (salesData: any[], goals: any[]) => {
    const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
    if (!apiKey) {
        return "API key not set. Please enter the Gemini API key in settings.";
    }

    const prompt = `
    Below is the recent sales data and target data for 4 business locations:
    Sales Data: ${JSON.stringify(salesData.slice(0, 20))}
    Target Data: ${JSON.stringify(goals)}

    Based on the above data, please write an analysis report including the following:
    1. Analysis of sales trends compared to the previous week
    2. Target achievement probability and peak season weighting results
    3. Estimated causes and solutions in case of sales decline
    4. Specific event suggestions to increase sales for next week
    5. Operational strategy considering weather and external factors (assume sunny, 15°C)

    Please write the report in Markdown format for easy reading by managers. ALL OUTPUT MUST BE IN ENGLISH.
  `;

    try {
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent?key=${apiKey}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [{ parts: [{ text: prompt }] }]
            })
        });

        const result = await response.json();
        return result.candidates[0].content.parts[0].text;
    } catch (e) {
        console.error(e);
        return "An error occurred during AI analysis.";
    }
};
