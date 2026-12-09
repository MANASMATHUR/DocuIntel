import { readFileSync } from 'fs';
import { join } from 'path';
import bcrypt from 'bcryptjs';
import dbConnect from '../lib/db/mongodb';
import User from '../lib/db/models/User';
import Case from '../lib/db/models/Case';
import ClauseTemplate from '../lib/db/models/ClauseTemplate';
import { normaliseDocumentText, buildPageMap, detectSections } from '../lib/legal/structure';

export const SAMPLE_NOTE = 'Pre-analysed sample contract. Upload your own to run a live analysis.';

export async function seedDemoWorkspace(options: { reset?: boolean } = {}) {
    await dbConnect();

    const demoEmail = 'demo@docuintel.local';
    let user = await User.findOne({ email: demoEmail });

    if (options.reset && user) {
        await Case.deleteMany({ user_id: user._id.toString() });
        await ClauseTemplate.deleteMany({ user_id: user._id.toString() });
    }

    if (!user) {
        const password = await bcrypt.hash('DemoPass123!', 10);
        user = await User.create({
            email: demoEmail,
            name: 'Demo Legal Reviewer',
            password,
            role: 'user',
            plan: 'pro',
            isDemo: true,
        });
    }

    const userId = user._id.toString();
    const contracts = [
        { slug: 'sample-saas-msa', file: 'saas-msa.txt', title: 'Sample SaaS Master Subscription Agreement' },
        { slug: 'sample-mutual-nda', file: 'mutual-nda.txt', title: 'Sample Mutual Non-Disclosure Agreement' },
        { slug: 'sample-procurement', file: 'procurement-agreement.txt', title: 'Sample Procurement Services Agreement' },
    ];

    let totalClauses = 0;
    for (const c of contracts) {
        const raw = readFileSync(join(process.cwd(), 'fixtures', 'contracts', c.file), 'utf-8');
        const norm = normaliseDocumentText(raw);
        const sections = detectSections(norm, buildPageMap(raw), c.slug);
        totalClauses += sections.length;

        await Case.findOneAndUpdate(
            { case_id: c.slug, user_id: userId },
            {
                case_id: c.slug,
                user_id: userId,
                title: c.title,
                filename: c.file,
                source: 'sample',
                sampleNote: SAMPLE_NOTE,
                status: 'completed',
                clauses: sections.map((s) => ({
                    clause_id: s.id,
                    heading: s.heading,
                    text: s.text,
                    startOffset: s.startOffset,
                    endOffset: s.endOffset,
                    page: s.page,
                })),
            },
            { upsert: true, new: true }
        );
    }

    const templates = JSON.parse(
        readFileSync(join(process.cwd(), 'fixtures', 'library', 'clause-templates.json'), 'utf-8')
    ) as Array<{ name: string; category: string; text: string; tags: string[] }>;

    for (const tpl of templates) {
        await ClauseTemplate.findOneAndUpdate(
            { user_id: userId, name: tpl.name },
            { user_id: userId, ...tpl },
            { upsert: true }
        );
    }

    console.log(`Seeded: 3 cases (${totalClauses} clauses), ${templates.length} templates, 3 playbooks`);
    return { cases: 3, clauses: totalClauses, templates: templates.length };
}

if (require.main === module) {
    const reset = process.argv.includes('--reset');
    seedDemoWorkspace({ reset })
        .then(() => process.exit(0))
        .catch((err) => {
            console.error(err);
            process.exit(1);
        });
}
