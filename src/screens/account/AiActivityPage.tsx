import React from 'react';
import { useStore } from 'zustand';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { LoadArea } from '../../components/ui/LoadArea';
import { Skeleton } from '../../components/ui/Skeleton';
import { Text } from '../../components/ui/Text';
import { type AiChange, listAiChanges } from '../../lib/aiActivity';
import { assistantOf } from '../../lib/assistants';
import { getDatabase } from '../../lib/db';
import { sessionResource } from '../../stores/resource';
import { useRead } from '../../stores/useResource';
import { useStyles } from '../../styles/useStyles';

const changes = sessionResource<AiChange[]>((rows) => !rows.length);
const reload = () => changes.run(async () => listAiChanges(await getDatabase()));

/** What was changed through the assistants. Nothing can be undone here. */
export const AiActivityPage: React.FC = () => {
  const { s } = useStyles();
  const { status, data } = useStore(changes);
  useRead(reload);
  return (
    <>
      <Text style={s.pageNote}>Changes you confirmed in an assistant, newest first. The last 100 are shown.</Text>
      <LoadArea state={status} skeleton={<Skeleton cards={4} />} onRetry={reload} style={s.gap12}>
        {status === 'empty' && (
          <Card>
            <EmptyState
              icon="lucide:history"
              title="No changes yet"
              description="When you confirm a change in an assistant, it shows here."
            />
          </Card>
        )}
        {data?.map((change) => (
          <ChangeCard key={change.id} change={change} />
        ))}
      </LoadArea>
    </>
  );
};

const ChangeCard: React.FC<{ change: AiChange }> = ({ change: { result, command, assistant, at } }) => {
  const { s } = useStyles();
  return (
    <Card>
      {result || !command ? (
        <Text style={s.menuTitle}>{result || 'The details of this change could not be read.'}</Text>
      ) : (
        <Text asIs style={s.menuTitle}>
          {command}
        </Text>
      )}
      {!!result && !!command && (
        <Text asIs style={s.menuDetail}>
          {command}
        </Text>
      )}
      {!!assistant && <Text style={s.menuDetail}>{assistantOf(assistant).name}</Text>}
      <Text asIs style={s.menuDetail}>
        {new Date(at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
      </Text>
    </Card>
  );
};
