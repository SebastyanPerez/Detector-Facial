import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api } from '../services/api';
import { useAuth } from './AuthContext';

export interface Department {
    id: string;
    name: string;
}

interface OrgContextType {
    departments: Department[];
    organizationName: string;
    loading: boolean;
    refreshDepartments: () => Promise<void>;
    refreshOrganization: () => Promise<void>;
}

const OrgContext = createContext<OrgContextType | undefined>(undefined);

export function OrgProvider({ children }: { children: React.ReactNode }) {
    const { user, isDemo } = useAuth();
    const [departments, setDepartments] = useState<Department[]>([]);
    const [organizationName, setOrganizationName] = useState('Atempo Control');
    const [loading, setLoading] = useState(false);

    const fetchDepartments = useCallback(async () => {
        if (!user && !isDemo) {
            setDepartments([]);
            setLoading(false);
            return;
        }
        try {
            setLoading(true);
            const response = await api.get('/api/v1/departments/');
            setDepartments(Array.isArray(response.data) ? response.data : []);
        } catch (error) {
            console.error('Error fetching departments:', error);
            setDepartments([]);
        } finally {
            setLoading(false);
        }
    }, [user, isDemo]);

    const fetchOrganization = useCallback(async () => {
        if (!user && !isDemo) {
            setOrganizationName('Atempo Control');
            return;
        }
        try {
            const settings = await api.getSettings();
            if (settings?.organization_name) {
                setOrganizationName(settings.organization_name);
            }
        } catch (error) {
            console.error('Error fetching organization settings:', error);
        }
    }, [user, isDemo]);

    useEffect(() => {
        fetchDepartments();
        fetchOrganization();
    }, [fetchDepartments, fetchOrganization]);

    return (
        <OrgContext.Provider
            value={{
                departments,
                organizationName,
                loading,
                refreshDepartments: fetchDepartments,
                refreshOrganization: fetchOrganization,
            }}
        >
            {children}
        </OrgContext.Provider>
    );
}

export function useOrg() {
    const context = useContext(OrgContext);
    if (context === undefined) {
        throw new Error('useOrg must be used within an OrgProvider');
    }
    return context;
}
