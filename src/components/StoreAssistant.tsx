import React from 'react';
import { AI_BLOCKED_REASON } from '../lib/LiteRTLM';
import { useHasModel } from '../lib/useHasModel';
import { AssistantChat, type AssistantProps } from './AssistantChat';
import { ModelManager } from './ModelManager';
import { EmptyState } from './ui/EmptyState';
import { Modal } from './ui/Modal';
import { useFields } from '../stores/useFields';

/** The Store Assistant. It stays locked until an AI model is downloaded, and locks again if the last one is deleted. */
export const StoreAssistant: React.FC<AssistantProps> = (props) => {
  const hasModel = useHasModel();
  const [{ managerOpen }, { managerOpen: setManagerOpen }] = useFields(() => ({
    managerOpen: false,
  }));

  if (hasModel) return <AssistantChat {...props} />;
  return (
    <Modal
      visible={props.visible && hasModel === false}
      title="Store Assistant"
      onClose={() => {
        setManagerOpen(false);
        props.onClose();
      }}
      fullScreen
    >
      <EmptyState
        icon="lucide:sparkles"
        title={AI_BLOCKED_REASON ? 'Not available here' : 'Download an AI model first'}
        description={
          AI_BLOCKED_REASON ??
          'The Store Assistant opens once a model is on this phone. You only download it once, and then it works without internet.'
        }
        actionLabel={AI_BLOCKED_REASON ? undefined : 'Choose a Model'}
        onAction={() => setManagerOpen(true)}
      />
      {managerOpen && props.visible && <ModelManager close={() => setManagerOpen(false)} />}
    </Modal>
  );
};
