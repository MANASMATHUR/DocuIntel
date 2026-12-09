import { MemorySaver } from '@langchain/langgraph';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { dirname } from 'path';
import v8 from 'v8';

/**
 * File-backed persistent checkpointer extending MemorySaver so checkpoints
 * (including Uint8Array buffers) survive process exits/restarts.
 */
export class FileCheckpointSaver extends MemorySaver {
    constructor(private readonly filePath: string) {
        super();
        if (existsSync(this.filePath)) {
            try {
                const raw = v8.deserialize(readFileSync(this.filePath));
                if (raw && typeof raw === 'object' && raw.storage) {
                    (this as unknown as { storage: Record<string, unknown> }).storage = raw.storage;
                }
            } catch {
                // Start fresh if corrupt
            }
        }
    }

    override async put(...args: Parameters<MemorySaver['put']>) {
        const res = await super.put(...args);
        this.flush();
        return res;
    }

    override async putWrites(...args: Parameters<MemorySaver['putWrites']>) {
        const res = await super.putWrites(...args);
        this.flush();
        return res;
    }

    private flush() {
        mkdirSync(dirname(this.filePath), { recursive: true });
        const storage = (this as unknown as { storage: Record<string, unknown> }).storage;
        writeFileSync(this.filePath, v8.serialize({ storage }));
    }
}
