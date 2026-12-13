"use client";

import { InfoButton } from "@/components/info-button";
import AttributeEditor from "@cloudscape-design/components/attribute-editor";
import Container from "@cloudscape-design/components/container";
import FormField from "@cloudscape-design/components/form-field";
import Header from "@cloudscape-design/components/header";
import Input from "@cloudscape-design/components/input";

const maxTags = 10;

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
    <Container
      header={
        <Header
          variant="h2"
          info={<InfoButton />}
          description="Apply tags to hosted zones to help organize and identify them."
        >
          Tags
        </Header>
      }
    >
      <FormField
        stretch
        errorText={error}
        constraintText={
          tags.length === maxTags
            ? "You’ve reached the limit of 10 tags."
            : `You can add up to ${maxTags - tags.length} more ${tags.length === maxTags - 1 ? "tag" : "tags"}.`
        }
      >
        <AttributeEditor
          items={tags}
          empty="No tags associated with this resource."
          addButtonText="Add tag"
          removeButtonText="Remove"
          disableAddButton={disabled || tags.length >= maxTags}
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
              label: "Value - optional",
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
