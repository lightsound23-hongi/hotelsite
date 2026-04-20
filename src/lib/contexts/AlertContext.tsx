"use client";

import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';

type AlertType = 'info' | 'success' | 'warning' | 'error';

interface AlertOptions {
    title?: string;
    message: string;
    type?: AlertType;
    onConfirm?: () => void;
    onCancel?: () => void;
    confirmText?: string;
    cancelText?: string;
    showCancel?: boolean;
    // Prompt support
    isPrompt?: boolean;
    defaultValue?: string;
    onPromptConfirm?: (value: string) => void;
}

interface AlertContextType {
    showAlert: (options: AlertOptions) => void;
    hideAlert: () => void;
    isOpen: boolean;
    options: AlertOptions;
}

const AlertContext = createContext<AlertContextType | undefined>(undefined);

export function AlertProvider({ children }: { children: ReactNode }) {
    const [isOpen, setIsOpen] = useState(false);
    const [options, setOptions] = useState<AlertOptions>({
        message: '',
        type: 'info'
    });

    const showAlert = useCallback((newOptions: AlertOptions) => {
        setOptions({
            title: newOptions.title || (newOptions.type === 'error' ? '오류' : newOptions.type === 'success' ? '성공' : '알림'),
            message: newOptions.message,
            type: newOptions.type || 'info',
            onConfirm: newOptions.onConfirm,
            onCancel: newOptions.onCancel,
            confirmText: newOptions.confirmText || '확인',
            cancelText: newOptions.cancelText || '취소',
            showCancel: newOptions.showCancel || false,
            isPrompt: newOptions.isPrompt || false,
            defaultValue: newOptions.defaultValue || '',
            onPromptConfirm: newOptions.onPromptConfirm
        });
        setIsOpen(true);
    }, []);

    const hideAlert = useCallback(() => {
        setIsOpen(false);
    }, []);

    return (
        <AlertContext.Provider value={{ showAlert, hideAlert, isOpen, options }}>
            {children}
        </AlertContext.Provider>
    );
}

export function useAlert() {
    const context = useContext(AlertContext);
    if (context === undefined) {
        throw new Error('useAlert must be used within an AlertProvider');
    }
    return context;
}
