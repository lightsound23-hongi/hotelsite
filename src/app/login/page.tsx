"use client";

import { useState } from "react";
import { useAuth } from "@/lib/auth/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Lock, Hotel } from "lucide-react";

export default function LoginPage() {
    const [id, setId] = useState("");
    const [pw, setPw] = useState("");
    const [error, setError] = useState("");
    const { login } = useAuth();

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError("");
        const result = await login(id, pw);
        if (!result) {
            setError("Invalid login credentials.");
        }
    };

    return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
            <Card className="w-full max-w-md shadow-xl border-t-4 border-t-indigo-500">
                <CardHeader className="text-center">
                    <div className="flex flex-col items-center gap-2 mb-8">
                        <div className="bg-indigo-600 p-4 rounded-2xl shadow-xl shadow-indigo-200 mb-2">
                            <Hotel className="w-8 h-8 text-white" />
                        </div>
                        <h1 className="text-3xl font-black tracking-tighter text-slate-900 uppercase">전주관광호텔</h1>
                        <p className="text-slate-500 font-bold text-xs mt-1 uppercase tracking-widest">Powered by HARMONY</p>
                    </div>
                </CardHeader>
                <CardContent>
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="space-y-2">
                            <Input
                                type="text"
                                placeholder="Username"
                                value={id}
                                onChange={(e) => setId(e.target.value)}
                                required
                                className="h-11 focus-visible:ring-indigo-500"
                            />
                        </div>
                        <div className="space-y-2">
                            <Input
                                type="password"
                                placeholder="Password"
                                value={pw}
                                onChange={(e) => setPw(e.target.value)}
                                required
                                className="h-11 focus-visible:ring-indigo-500"
                            />
                        </div>
                        {error && <p className="text-sm text-red-500 font-medium">{error}</p>}
                        <Button type="submit" className="w-full h-11 text-base font-semibold bg-indigo-600 hover:bg-indigo-700 transition-colors">
                            Login
                        </Button>
                    </form>
                    <div className="mt-6 text-xs text-center text-slate-400">
                        &copy; 2026 Integrated Management System.
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
