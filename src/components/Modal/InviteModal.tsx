import React, { useEffect, useState } from "react";
import { Modal, TextInput, ActionIcon, Badge, Stack, Text, Group } from "@mantine/core";
import { IconCopy, IconWifi } from "@tabler/icons-react";
import {
  fetchLocalInfo,
  toLanShareUrl,
  type LocalInfoResponse,
} from "../../utils/utils";
import { QrCodeImage } from "../LocalNetwork/LocalNetwork";

export const InviteModal = ({
  closeInviteModal,
}: {
  closeInviteModal: () => void;
}) => {
  const [inviteLinkCopied, setInviteLinkCopied] = useState(false);
  const [localInfo, setLocalInfo] = useState<LocalInfoResponse | null>(null);

  useEffect(() => {
    void fetchLocalInfo().then((info) => {
      if (info) {
        setLocalInfo(info);
      }
    });
  }, []);

  const shareUrl = toLanShareUrl(
    window.location.href,
    localInfo?.lanUrls ?? [],
  );
  const showLanQr =
    Boolean(localInfo?.offlineMode) || shareUrl !== window.location.href;

  const handleCopyInviteLink = () => {
    navigator.clipboard.writeText(shareUrl);
    setInviteLinkCopied(true);
  };

  return (
    <Modal
      opened
      centered
      onClose={closeInviteModal}
      title="Invite friends and watch together!"
    >
      <Stack gap="sm">
        {localInfo?.offlineMode && (
          <Badge
            color="teal"
            variant="light"
            leftSection={<IconWifi size={12} />}
            w="fit-content"
          >
            Offline LAN Mode — Same Wi-Fi / Hotspot
          </Badge>
        )}
        <TextInput
          label="Copy and share this link:"
          readOnly
          rightSection={
            <ActionIcon onClick={handleCopyInviteLink} color="teal">
              <IconCopy size={16} />
            </ActionIcon>
          }
          value={shareUrl}
        />
        {inviteLinkCopied && (
          <Text size="sm" fw={700} c="green">
            Link copied to clipboard.
          </Text>
        )}
        {showLanQr && (
          <Group justify="center" mt="xs">
            <Stack align="center" gap={4}>
              <QrCodeImage value={shareUrl} size={172} />
              <Text size="xs" c="dimmed">
                Scan from a nearby phone or tablet on the same network
              </Text>
            </Stack>
          </Group>
        )}
      </Stack>
    </Modal>
  );
};
