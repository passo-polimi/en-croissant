import { Alert, Button, Code, Group, Stack, Text } from "@mantine/core";
import { IconAlertTriangle, IconRotateClockwise } from "@tabler/icons-react";
import React from "react";

interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallbackTitle?: string;
  onReset?: () => void;
}

interface ErrorBoundaryState {
  error: Error | null;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  override componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("ErrorBoundary caught:", error, info);
  }

  private handleReset = () => {
    this.setState({ error: null });
    this.props.onReset?.();
  };

  override render() {
    if (this.state.error) {
      return (
        <Stack p="md" gap="sm" style={{ height: "100%", overflowY: "auto" }}>
          <Alert
            color="red"
            variant="light"
            icon={<IconAlertTriangle size={18} />}
            title={this.props.fallbackTitle ?? "Si è verificato un errore nella schermata"}
          >
            <Text size="sm" mb="xs">
              {this.state.error.message || "Errore sconosciuto"}
            </Text>
            {this.state.error.stack && (
              <Code block style={{ maxHeight: 160, overflow: "auto", fontSize: 11 }}>
                {this.state.error.stack}
              </Code>
            )}
          </Alert>
          <Group>
            <Button
              size="sm"
              leftSection={<IconRotateClockwise size={16} />}
              onClick={this.handleReset}
            >
              Riprova
            </Button>
          </Group>
        </Stack>
      );
    }

    return this.props.children;
  }
}
