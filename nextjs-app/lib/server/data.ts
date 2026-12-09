import { getCurrentUser, type UserPayload } from '@/lib/auth';
import dbConnect from '@/lib/db/mongodb';
import Case from '@/lib/db/models/Case';
import ClauseTemplate from '@/lib/db/models/ClauseTemplate';
import Settings from '@/lib/db/models/Settings';
import User from '@/lib/db/models/User';

export async function getSessionUser(): Promise<UserPayload | null> {
    return getCurrentUser();
}

export async function getCasesForUser(userId: string) {
    try {
        await dbConnect();
        const cases = await Case.find({ user_id: userId }).sort({ createdAt: -1 }).lean();
        return cases.map((c: Record<string, unknown>) => ({
            ...c,
            date: c.date || c.createdAt || new Date(),
        }));
    } catch {
        // Fallback when MongoDB is unreachable (e.g. Vercel deployment with DB down)
        const memStore: Map<string, any> = (global as any).__caseStore ?? new Map();
        return Array.from(memStore.values()).filter((c: any) => c.user_id === userId);
    }
}

export async function getTemplatesForUser(userId: string) {
    try {
        await dbConnect();
        const templates = await ClauseTemplate.find({ user_id: userId }).sort({ createdAt: -1 }).lean();
        return templates;
    } catch {
        return [];
    }
}

export async function getSettingsForUser(userId: string) {
    try {
        await dbConnect();
        const [settings, user] = await Promise.all([
            Settings.findOne({ userId: userId }).lean(),
            User.findById(userId).lean(),
        ]);

        return {
            profile: {
                fullName: user?.name || '',
                email: user?.email || '',
            },
            notifications: settings?.notifications || { email: true, push: false, marketing: false },
            appearance: settings?.appearance || { theme: 'Dark', compactMode: false },
        };
    } catch {
        return {
            profile: { fullName: 'Demo User', email: 'demo@docuintel.internal' },
            notifications: { email: true, push: false, marketing: false },
            appearance: { theme: 'Dark', compactMode: false },
        };
    }
}

export async function getCaseById(userId: string, caseId: string) {
    try {
        await dbConnect();
        return Case.findOne({ case_id: caseId, user_id: userId }).lean();
    } catch {
        const memStore: Map<string, any> = (global as any).__caseStore ?? new Map();
        return memStore.get(caseId) || null;
    }
}
