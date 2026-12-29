'use client';



import { GeoCitationPanelPrimaryView } from './GeoCitationPanelPrimaryView';
import { GeoCitationPanelSecondaryView } from './GeoCitationPanelSecondaryView';
import { useGeoCitationPanelModel } from './useGeoCitationPanelModel';

export function GeoCitationPanel() {
  const model = useGeoCitationPanelModel();
  return (
    <div className="space-y-4">
        <GeoCitationPanelPrimaryView model={model} />
        <GeoCitationPanelSecondaryView model={model} />
    </div>
  );
}
