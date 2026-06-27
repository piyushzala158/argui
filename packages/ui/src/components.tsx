import type { ComponentType, ReactNode } from "react";
import { useEffect, useState } from "react";
import {
  useAgent,
  useArguiState,
  useArtifact,
  useAttachment,
  useCitation,
  useMessage,
  useMessageParts,
  usePart,
  useRegistry,
  useThreadMessages,
  useTool
} from "@argui/react";

export type EmptyStateProps = {
  readonly children?: ReactNode;
};

export function EmptyState({ children = "Nothing to show yet." }: EmptyStateProps) {
  return <p data-argui-empty="true">{children}</p>;
}

export function Thread({ threadId }: { readonly threadId: string }) {
  return <Messages threadId={threadId} />;
}

export function Messages({ threadId }: { readonly threadId: string }) {
  const messages = useThreadMessages(threadId);
  if (messages.length === 0) {
    return <EmptyState>No messages yet.</EmptyState>;
  }

  return (
    <div data-argui-messages="true">
      {messages.map((message) => (
        <Message key={message.id} messageId={message.id} />
      ))}
    </div>
  );
}

export function Message({ messageId }: { readonly messageId: string }) {
  const message = useMessage(messageId);
  const parts = useMessageParts(messageId);
  if (message === undefined) {
    return <EmptyState>Unknown message.</EmptyState>;
  }

  return (
    <article data-argui-message={message.role} data-status={message.status}>
      <header>
        <strong>{message.role}</strong>
        <span>{message.status}</span>
      </header>
      <div>
        {parts.map((part) => (
          <Part key={part.id} partId={part.id} />
        ))}
      </div>
    </article>
  );
}

export function Part({ partId }: { readonly partId: string }) {
  const part = usePart(partId);
  if (part === undefined) {
    return <EmptyState>Unknown part.</EmptyState>;
  }

  if (part.type === "text") {
    return <TextPart partId={partId} />;
  }

  if (part.type === "thinking") {
    return <Thinking partId={partId} />;
  }

  if (part.type === "reasoning") {
    return <Reasoning partId={partId} />;
  }

  return (
    <section data-argui-part={part.type} data-status={part.status}>
      <strong>{part.type}</strong>
      <p>{part.content || "(empty)"}</p>
    </section>
  );
}

export function TextPart({ partId }: { readonly partId: string }) {
  const part = usePart(partId);
  if (part === undefined) {
    return <EmptyState>Unknown text part.</EmptyState>;
  }

  return (
    <p data-argui-text-part="true" data-status={part.status}>
      {part.content}
    </p>
  );
}

export function Thinking({ partId }: { readonly partId: string }) {
  const part = usePart(partId);
  return <p data-argui-thinking="true">{part?.content ?? ""}</p>;
}

export function Reasoning({ partId }: { readonly partId: string }) {
  const part = usePart(partId);
  return <p data-argui-reasoning="true">{part?.content ?? ""}</p>;
}

export function ToolCall({ toolId }: { readonly toolId: string }) {
  const tool = useTool(toolId);
  const custom = useRegisteredRenderer("tool", tool?.name, { tool });
  if (tool === undefined) {
    return <EmptyState>Unknown tool call.</EmptyState>;
  }

  if (custom !== undefined) {
    return custom;
  }

  return (
    <article data-argui-tool={tool.name} data-status={tool.status}>
      <header>
        <strong>{tool.name}</strong>
        <span>{tool.status}</span>
      </header>
      {tool.progress === undefined ? null : <progress value={tool.progress} max={1} />}
      {tool.output === undefined ? null : <pre>{JSON.stringify(tool.output, null, 2)}</pre>}
    </article>
  );
}

export function AgentTimeline({ agentId }: { readonly agentId: string }) {
  const agent = useAgent(agentId);
  const state = useArguiState();
  if (agent === undefined) {
    return <EmptyState>Unknown agent.</EmptyState>;
  }

  const steps = state.indexes.agentSteps[agent.id] ?? [];

  return (
    <article data-argui-agent={agent.id} data-status={agent.status}>
      <header>
        <strong>{agent.name ?? agent.id}</strong>
        <span>{agent.status}</span>
      </header>
      <ol>
        {steps.map((stepId) => {
          const step = state.agentSteps[stepId];
          return step === undefined ? null : <li key={step.id}>{step.title}</li>;
        })}
      </ol>
    </article>
  );
}

export function Artifact({ artifactId }: { readonly artifactId: string }) {
  const artifact = useArtifact(artifactId);
  const custom = useRegisteredRenderer("artifact", artifact?.type, { artifact });
  if (artifact === undefined) {
    return <EmptyState>Unknown artifact.</EmptyState>;
  }

  if (custom !== undefined) {
    return custom;
  }

  return (
    <article data-argui-artifact={artifact.type} data-status={artifact.status}>
      <header>
        <strong>{artifact.title ?? artifact.type}</strong>
        <span>{artifact.status}</span>
      </header>
      <pre>{JSON.stringify(artifact.content ?? null, null, 2)}</pre>
    </article>
  );
}

export function Attachment({ attachmentId }: { readonly attachmentId: string }) {
  const attachment = useAttachment(attachmentId);
  if (attachment === undefined) {
    return <EmptyState>Unknown attachment.</EmptyState>;
  }

  return <span data-argui-attachment="true">{attachment.name}</span>;
}

export function Citation({ citationId }: { readonly citationId: string }) {
  const citation = useCitation(citationId);
  if (citation === undefined) {
    return <EmptyState>Unknown citation.</EmptyState>;
  }

  return (
    <cite data-argui-citation="true">
      {citation.title ?? citation.source ?? citation.url ?? citation.id}
    </cite>
  );
}

function useRegisteredRenderer(
  kind: string,
  type: string | undefined,
  props: unknown
): ReactNode | undefined {
  const registry = useRegistry();
  const [Renderer, setRenderer] = useState<ComponentType<Record<string, unknown>> | undefined>();

  useEffect(() => {
    let active = true;
    setRenderer(undefined);

    if (type === undefined) {
      return () => {
        active = false;
      };
    }

    const renderer =
      registry.resolve<Record<string, unknown>>(`${kind}:${type}`) ??
      registry.resolve<Record<string, unknown>>(type);
    if (renderer === undefined) {
      return () => {
        active = false;
      };
    }

    void renderer.load().then((module) => {
      if (active) {
        setRenderer(() => module.default as ComponentType<Record<string, unknown>>);
      }
    });

    return () => {
      active = false;
    };
  }, [kind, registry, type]);

  return Renderer === undefined ? undefined : <Renderer {...(props as Record<string, unknown>)} />;
}
