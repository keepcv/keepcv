import type { Uuid } from "@keepcv/schema";
import { Failure } from "../../../app/states.js";
import { Button } from "../../../components/ui/button.js";
import { Panel, PanelBody, PanelHeader } from "../../../components/ui/panel.js";
import type { ApiClient } from "../../../lib/api.js";
import { useDeletedVersions, useRecoverVersion } from "../api/use-versions.js";

const deadline = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

export function DeletedVersions({ client, resumeId }: { client: ApiClient; resumeId: Uuid }) {
  const versions = useDeletedVersions(client, resumeId);
  const recover = useRecoverVersion(client, resumeId);
  if (versions.error) return <Failure error={versions.error} />;
  if (!versions.data?.length) return null;

  return (
    <Panel>
      <PanelHeader title="Recently deleted">Restore deleted Versions to your timeline.</PanelHeader>
      <PanelBody>
        {recover.error ? <Failure error={recover.error} /> : null}
        <ul className="space-y-2">
          {versions.data.map(({ id, seq, deletion }) => {
            if (!deletion) return null;
            const purgeAfter = deletion.purgeAfter === null ? null : new Date(deletion.purgeAfter);
            const expired = purgeAfter !== null && purgeAfter.getTime() <= Date.now();
            return (
              <li key={id} className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-medium">Version #{seq}</p>
                  <p className="text-xs text-text-muted">
                    {purgeAfter === null
                      ? "Held for review after import."
                      : expired
                        ? "Recovery window ended."
                        : `Recover by ${deadline.format(purgeAfter)}.`}
                  </p>
                </div>
                <Button disabled={recover.isPending || expired} onClick={() => recover.mutate(id)}>
                  Restore to timeline
                </Button>
              </li>
            );
          })}
        </ul>
      </PanelBody>
    </Panel>
  );
}
