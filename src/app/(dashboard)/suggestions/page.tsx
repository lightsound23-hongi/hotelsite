"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Sparkles, RefreshCw, Send, Loader2 } from "lucide-react";
import { analyzeSalesWithAI } from "@/lib/ai/gemini";
import { getAllStoresData } from "@/lib/firebase/storeService";
import ReactMarkdown from "react-markdown";

export default function SuggestionsPage() {
    const [report, setReport] = useState<string>("");
    const [loading, setLoading] = useState(false);

    const generateReport = async () => {
        setLoading(true);
        try {
            const data = await getAllStoresData();
            const aiResponse = await analyzeSalesWithAI(data, []);
            setReport(aiResponse);
        } catch (e) {
            setReport("An error occurred while fetching data.");
        }
        setLoading(false);
    };

    useEffect(() => {
        // Initial generation or load from cache
    }, []);

    return (
        <div className="max-w-5xl mx-auto space-y-6 animate-in fade-in zoom-in duration-700">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h2 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
                        <Sparkles className="w-6 h-6 text-indigo-500" />
                        AI Analysis & Strategic Suggestions
                    </h2>
                    <p className="text-slate-500 text-sm">Gemini AI generates customized reports based on real-time data.</p>
                </div>
                <Button
                    onClick={generateReport}
                    disabled={loading}
                    className="bg-indigo-600 hover:bg-indigo-700 shadow-lg shadow-indigo-100 h-11"
                >
                    {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <RefreshCw className="w-4 h-4 mr-2" />}
                    Generate New Analysis
                </Button>
            </div>

            <div className="grid grid-cols-1 gap-6">
                <Card className="border-none shadow-xl bg-white overflow-hidden min-h-[500px]">
                    <CardHeader className="bg-slate-50 border-b">
                        <div className="flex items-center justify-between">
                            <CardTitle className="text-lg font-bold text-slate-800">Weekly Comprehensive Strategy Report</CardTitle>
                            <div className="bg-indigo-100 text-indigo-700 text-[10px] font-bold px-2 py-1 rounded">PRO AI ENGINE</div>
                        </div>
                        <CardDescription>
                            Last generated: {new Date().toLocaleDateString('en-US')}
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="p-8 prose prose-slate max-w-none prose-headings:text-indigo-900 prose-strong:text-indigo-700">
                        {!report && !loading ? (
                            <div className="flex flex-col items-center justify-center py-24 text-center space-y-4">
                                <div className="bg-indigo-50 p-6 rounded-full">
                                    <Sparkles className="w-12 h-12 text-indigo-300" />
                                </div>
                                <div>
                                    <h3 className="text-xl font-bold text-slate-800">No report generated yet.</h3>
                                    <p className="text-slate-500 max-w-sm mt-2">Click the button above to start AI analysis. <br />Analyzes sales trends over the last 30 days.</p>
                                </div>
                            </div>
                        ) : loading ? (
                            <div className="space-y-4 py-8">
                                <div className="h-4 bg-slate-100 rounded w-3/4 animate-pulse"></div>
                                <div className="h-4 bg-slate-100 rounded w-full animate-pulse"></div>
                                <div className="h-4 bg-slate-100 rounded w-5/6 animate-pulse"></div>
                                <div className="h-4 bg-slate-100 rounded w-2/3 animate-pulse"></div>
                                <div className="h-24 bg-slate-100 rounded w-full animate-pulse mt-8"></div>
                                <div className="text-center text-xs text-indigo-400 font-medium pt-8">Gemini AI is performing an in-depth data analysis...</div>
                            </div>
                        ) : (
                            <div className="animate-in fade-in slide-in-from-bottom-2 duration-1000">
                                <ReactMarkdown>
                                    {report}
                                </ReactMarkdown>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
