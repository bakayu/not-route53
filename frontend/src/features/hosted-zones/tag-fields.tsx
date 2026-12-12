"use client";

import AttributeEditor from "@cloudscape-design/components/attribute-editor";
import Container from "@cloudscape-design/components/container";
import FormField from "@cloudscape-design/components/form-field";
import Header from "@cloudscape-design/components/header";
import Input from "@cloudscape-design/components/input";

export type TagDraft = { key: string; value: string };

export function TagFields({
  tags,
  onChange,
  disabled,
  error,
}: {
  tags: TagDraft[];
  onChange: (tags: TagDraft[]) => void;
  disabled: boolean;
  error?: string;
}) {
  function replace(index: number, field: keyof TagDraft, value: string) {
    onChange(
      tags.map((tag, i) => (i === index ? { ...tag, [field]: value } : tag)),
    );
  }

  return (
    <Container header={<Header variant="h2">Tags</Header>}>
      <FormField errorText={error}>
        <AttributeEditor
          items={tags}
          empty="No tags"
          addButtonText="Add tag"
          removeButtonText="Remove"
          disableAddButton={disabled || tags.length >= 10}
          isItemRemovable={() => !disabled}
          onAddButtonClick={() => onChange([...tags, { key: "", value: "" }])}
          onRemoveButtonClick={({ detail }) =>
            onChange(tags.filter((_, i) => i !== detail.itemIndex))
          }
          definition={[
            {
              label: "Key",
              control: (tag, index) => (
                <Input
                  value={tag.key}
                  disabled={disabled}
                  onChange={({ detail }) => replace(index, "key", detail.value)}
                />
              ),
            },
            {
              label: "Value",
              control: (tag, index) => (
                <Input
                  value={tag.value}
                  disabled={disabled}
                  onChange={({ detail }) =>
                    replace(index, "value", detail.value)
                  }
                />
              ),
            },
          ]}
        />
      </FormField>
    </Container>
  );
}
