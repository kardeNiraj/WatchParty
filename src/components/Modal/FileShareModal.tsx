import React from "react";
import { Modal, Button, Table } from "@mantine/core";
import { isHlsPublishSupported } from "../../utils/hlsPublisher";

export const FileShareModal = (props: {
  closeModal: () => void;
  startFileShare: (useRelay: boolean, options?: { direct?: boolean }) => void;
}) => {
  const { closeModal } = props;
  const canRelay = isHlsPublishSupported();
  return (
    <Modal
      opened
      onClose={closeModal}
      title="Share a file"
      size="auto"
      centered
    >
      <div>You're about to share a file from your device.</div>
      <Table.ScrollContainer minWidth={480} mt="sm">
        <Table striped>
        <Table.Thead>
          <Table.Tr>
            <Table.Th />
            <Table.Th>Standard (P2P)</Table.Th>
            <Table.Th>Relay</Table.Th>
            <Table.Th>Direct</Table.Th>
          </Table.Tr>
        </Table.Thead>

        <Table.Tbody>
          <Table.Tr>
            <Table.Td>Method</Table.Td>
            <Table.Td>
              Stream your video to each viewer from your device.
            </Table.Td>
            <Table.Td>
              Stream your video to our relay server, which distributes it to
              viewers, reducing bandwidth usage.
            </Table.Td>
            <Table.Td>
              Stream the original file directly to each viewer at full quality
              (no re-encoding on sharer; works on Safari).
            </Table.Td>
          </Table.Tr>
          <Table.Tr>
            <Table.Td>Latency</Table.Td>
            <Table.Td>{`<1s`}</Table.Td>
            <Table.Td>{`~3s`}</Table.Td>
            <Table.Td>{`<1s`}</Table.Td>
          </Table.Tr>
          <Table.Tr>
            <Table.Td>Recommended Max Viewers</Table.Td>
            <Table.Td>5</Table.Td>
            <Table.Td>100+</Table.Td>
            <Table.Td>2–5</Table.Td>
          </Table.Tr>
          <Table.Tr>
            <Table.Td>Recommended Upload Speed</Table.Td>
            <Table.Td>5 Mbps per viewer</Table.Td>
            <Table.Td>5 Mbps</Table.Td>
            <Table.Td>File bitrate per viewer</Table.Td>
          </Table.Tr>
          <Table.Tr>
            <Table.Td></Table.Td>
            <Table.Td>
              <Button
                onClick={() => {
                  props.startFileShare(false);
                  props.closeModal();
                }}
              >
                Start Fileshare
              </Button>
            </Table.Td>
            <Table.Td>
              <Button
                color="orange"
                disabled={!canRelay}
                onClick={() => {
                  props.startFileShare(true);
                  props.closeModal();
                }}
              >
                Start Fileshare w/Relay
              </Button>
            </Table.Td>
            <Table.Td>
              <Button
                color="orange"
                onClick={() => {
                  props.startFileShare(false, { direct: true });
                  props.closeModal();
                }}
              >
                Start Direct Fileshare
              </Button>
            </Table.Td>
          </Table.Tr>
        </Table.Tbody>
        </Table>
      </Table.ScrollContainer>
    </Modal>
  );
};
