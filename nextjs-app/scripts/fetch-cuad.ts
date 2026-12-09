import { mkdir, writeFile, readFile } from 'fs/promises';
import { existsSync } from 'fs';
import { join } from 'path';
import { ClauseType } from '../lib/legal/taxonomy';

export interface LabelledClause {
    contractId: string;
    contractText: string;
    clauseType: string;
    mappedType: ClauseType;
    text: string;
    startOffset: number;
    endOffset: number;
}

export const CUAD_TO_TAXONOMY: Record<string, ClauseType> = {
    'Anti-Assignment': 'assignment',
    'Audit Rights': 'audit_rights',
    'Cap On Liability': 'limitation_of_liability',
    'Uncapped Liability': 'limitation_of_liability',
    'Change Of Control': 'assignment',
    'Exclusivity': 'exclusivity',
    'Governing Law': 'governing_law',
    'Insurance': 'insurance',
    'Ip Ownership Assignment': 'ip_ownership',
    'Joint Ip Ownership': 'ip_ownership',
    'License Grant': 'license_grant',
    'Non-Compete': 'non_compete',
    'Non-Disparagement': 'other',
    'Notice Period To Terminate Renewal': 'auto_renewal',
    'Renewal Term': 'auto_renewal',
    'Termination For Convenience': 'termination',
    'Warranty Duration': 'warranty',
};

export function mapCuadLabel(label: string): ClauseType {
    return CUAD_TO_TAXONOMY[label] ?? 'other';
}

const CUAD_URL =
    'https://huggingface.co/datasets/theatticusproject/cuad-qa/resolve/main/CUAD_v1.json';

async function main() {
    const dataDir = join(process.cwd(), 'eval', 'data');
    await mkdir(dataDir, { recursive: true });

    const rawPath = join(dataDir, 'CUAD_v1.json');
    if (!existsSync(rawPath)) {
        console.log(`Downloading CUAD v1 from ${CUAD_URL}...`);
        const res = await fetch(CUAD_URL, { signal: AbortSignal.timeout(60_000) });
        if (!res.ok) {
            throw new Error(`Failed to download CUAD: HTTP ${res.status}`);
        }
        const buf = Buffer.from(await res.arrayBuffer());
        await writeFile(rawPath, buf);
        console.log(`Saved ${rawPath} (${buf.length} bytes)`);
    }

    const raw = JSON.parse(await readFile(rawPath, 'utf-8')) as {
        data: Array<{
            title: string;
            paragraphs: Array<{
                context: string;
                qas: Array<{
                    question: string;
                    answers: Array<{ text: string; answer_start: number }>;
                }>;
            }>;
        }>;
    };

    const records: LabelledClause[] = [];
    for (const doc of raw.data) {
        for (const para of doc.paragraphs) {
            for (const qa of para.qas) {
                const match = qa.question.match(/related to "([^"]+)"/);
                const label = match ? match[1] : 'Other';
                for (const ans of qa.answers) {
                    records.push({
                        contractId: doc.title,
                        contractText: para.context,
                        clauseType: label,
                        mappedType: mapCuadLabel(label),
                        text: ans.text,
                        startOffset: ans.answer_start,
                        endOffset: ans.answer_start + ans.text.length,
                    });
                }
            }
        }
    }

    const smokeContracts = Array.from(new Set(records.map((r) => r.contractId))).slice(0, 10);
    const fullContracts = Array.from(new Set(records.map((r) => r.contractId))).slice(0, 50);

    await writeFile(
        join(dataDir, 'smoke.json'),
        JSON.stringify(records.filter((r) => smokeContracts.includes(r.contractId)), null, 2)
    );
    await writeFile(
        join(dataDir, 'full.json'),
        JSON.stringify(records.filter((r) => fullContracts.includes(r.contractId)), null, 2)
    );

    console.log(`Parsed ${records.length} CUAD annotations into smoke.json (10 contracts) and full.json (50 contracts).`);
}

if (require.main === module) {
    main().catch((err) => {
        console.error(err instanceof Error ? err.message : err);
        process.exit(1);
    });
}
