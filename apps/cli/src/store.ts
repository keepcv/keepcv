import type { Repositories } from "@keepcv/core";
import { type LocalStore, MigrationHistoryError, openLocalStore, runAsOwner } from "@keepcv/db";
import type { Uuid } from "@keepcv/schema";
import { privateDirectory } from "./private-file.js";

export class StoreUnavailableError extends Error {
  constructor(dataDir: string, cause: unknown) {
    super(
      `Cannot open the store at ${dataDir}. Check the path is writable and that nothing else is using it.`,
      { cause },
    );
    this.name = "StoreUnavailableError";
  }
}

export async function upgradeStore(dataDir: string): Promise<void> {
  const store = openLocalStore({ dataDir });
  try {
    await store.migrate({ adoptLegacy: true });
  } finally {
    await store.close();
  }
}

export async function openStore(dataDir: string): Promise<{ store: LocalStore; ownerId: Uuid }> {
  let store: LocalStore | undefined;
  try {
    await privateDirectory(dataDir);
    store = openLocalStore({ dataDir });
    await store.migrate();
    return { store, ownerId: await store.ensureLocalOwner() };
  } catch (cause) {
    // Half-opened is still open: PGlite holds the directory until it is closed.
    await store?.close().catch(() => undefined);
    if (cause instanceof MigrationHistoryError) {
      throw new Error(
        "This store needs a database upgrade. Back up with your previous KeepCV version, then run keepcv upgrade-store or restore into a new data directory. See the KeepCV upgrade guide.",
        { cause },
      );
    }
    throw new StoreUnavailableError(dataDir, cause);
  }
}

export async function withStore<T>(
  dataDir: string,
  work: (repositories: Repositories) => Promise<T>,
): Promise<T> {
  const { store, ownerId } = await openStore(dataDir);
  try {
    return await runAsOwner(ownerId, async () => await store.unitOfWork.run(work));
  } finally {
    await store.close();
  }
}
