import React, { useCallback, useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  ActionIcon,
  Alert,
  Badge,
  Button,
  CopyButton,
  Group,
  Paper,
  SimpleGrid,
  Stack,
  Text,
  Title,
  Tooltip,
} from "@mantine/core";
import {
  IconCheck,
  IconCopy,
  IconDevices,
  IconPlayerPlay,
  IconRefresh,
  IconUsers,
  IconWifi,
} from "@tabler/icons-react";
import { fetchLocalInfo, type LocalInfoResponse } from "../../utils/utils";

export const QrCodeImage = ({
  value,
  size = 160,
}: {
  value: string;
  size?: number;
}) => {
  const [dataUrl, setDataUrl] = useState<string>("");

  useEffect(() => {
    let cancelled = false;
    if (!value) {
      setDataUrl("");
      return;
    }
    QRCode.toDataURL(value, { width: size, margin: 1 })
      .then((url) => {
        if (!cancelled) {
          setDataUrl(url);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setDataUrl("");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [value, size]);

  if (!dataUrl) {
    return null;
  }
  return (
    <img
      src={dataUrl}
      alt={`QR code for ${value}`}
      width={size}
      height={size}
      style={{ borderRadius: 8, background: "#fff", padding: 4 }}
    />
  );
};

export const LocalNetworkPanel = () => {
  const [info, setInfo] = useState<LocalInfoResponse | null>(null);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchLocalInfo();
      if (data) {
        setInfo(data);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!info?.offlineMode) {
      return;
    }
    const timer = window.setInterval(() => {
      void refresh();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [info?.offlineMode, refresh]);

  if (!info?.offlineMode) {
    return null;
  }

  const primaryLanUrl = info.lanUrls[0] || window.location.origin;

  return (
    <div style={{ width: "100%", padding: "0 14px" }}>
      <Paper
        withBorder
        radius="md"
        p="lg"
        mx="auto"
        my="lg"
        style={{ maxWidth: 1140, width: "100%" }}
      >
      <Stack gap="md">
        <Group justify="space-between" align="center" wrap="wrap">
          <Group gap="sm">
            <IconWifi size={22} />
            <Title order={4}>Nearby on Your Local Network</Title>
            <Badge color="teal" variant="light">
              Offline LAN Mode
            </Badge>
          </Group>
          <Button
            size="xs"
            variant="light"
            leftSection={<IconRefresh size={14} />}
            loading={loading}
            onClick={() => void refresh()}
          >
            Refresh
          </Button>
        </Group>

        {!window.isSecureContext && (
          <Alert color="yellow" title="HTTP LAN Notice">
            Local File Share works over HTTP. For Screen Share and Video Chat on
            other devices, configure <code>SSL_KEY_FILE</code> and{" "}
            <code>SSL_CRT_FILE</code> on the host server for HTTPS.
          </Alert>
        )}

        <SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg">
          <Stack gap="xs">
            <Text fw={600} size="sm">
              Active Local Rooms ({info.rooms.length})
            </Text>
            {info.rooms.length === 0 ? (
              <Text size="sm" c="dimmed">
                No active rooms yet. Click New Room above, then share a local
                video file or your screen with nearby devices.
              </Text>
            ) : (
              <Stack gap="xs">
                {info.rooms.map((room) => (
                  <Paper key={room.roomId} withBorder p="xs" radius="sm">
                    <Group justify="space-between" wrap="nowrap">
                      <Stack gap={2} style={{ minWidth: 0 }}>
                        <Text fw={600} size="sm" truncate>
                          {room.roomId.slice(1)}
                        </Text>
                        <Group gap="xs">
                          <Badge
                            size="xs"
                            variant="light"
                            leftSection={<IconUsers size={10} />}
                          >
                            {room.users} {room.users === 1 ? "user" : "users"}
                          </Badge>
                          {room.mediaType && (
                            <Badge size="xs" color="blue" variant="light">
                              {room.mediaType}
                            </Badge>
                          )}
                        </Group>
                      </Stack>
                      <Button
                        component="a"
                        href={`/watch${room.roomId}`}
                        size="xs"
                        leftSection={<IconPlayerPlay size={14} />}
                      >
                        Join
                      </Button>
                    </Group>
                  </Paper>
                ))}
              </Stack>
            )}
          </Stack>

          <Stack gap="xs">
            <Text fw={600} size="sm">
              Connect Nearby Devices
            </Text>
            <Text size="xs" c="dimmed">
              Devices on the same Wi-Fi or hotspot can scan this QR code or open
              a local address below:
            </Text>
            <Group align="flex-start" gap="md" wrap="wrap">
              <QrCodeImage value={primaryLanUrl} size={136} />
              <Stack gap={6} style={{ flex: "1 1 200px", minWidth: 0 }}>
                {info.lanUrls.map((url) => (
                  <Group key={url} gap={6} wrap="nowrap">
                    <Text
                      size="xs"
                      ff="monospace"
                      truncate
                      style={{ flex: 1 }}
                    >
                      {url}
                    </Text>
                    <CopyButton value={url}>
                      {({ copied, copy }) => (
                        <Tooltip label={copied ? "Copied" : "Copy URL"}>
                          <ActionIcon
                            size="sm"
                            variant="light"
                            color={copied ? "teal" : "gray"}
                            onClick={copy}
                          >
                            {copied ? (
                              <IconCheck size={14} />
                            ) : (
                              <IconCopy size={14} />
                            )}
                          </ActionIcon>
                        </Tooltip>
                      )}
                    </CopyButton>
                  </Group>
                ))}
                {info.peers.length > 0 && (
                  <Stack gap={4} mt="xs">
                    <Group gap={4}>
                      <IconDevices size={14} />
                      <Text size="xs" fw={600}>
                        Discovered WatchParty Servers (mDNS)
                      </Text>
                    </Group>
                    {info.peers.map((peer) => (
                      <Button
                        key={peer.url}
                        component="a"
                        href={peer.url}
                        size="compact-xs"
                        variant="subtle"
                      >
                        {peer.name} — {peer.url}
                      </Button>
                    ))}
                  </Stack>
                )}
              </Stack>
            </Group>
          </Stack>
        </SimpleGrid>
      </Stack>
    </Paper>
    </div>
  );
};
