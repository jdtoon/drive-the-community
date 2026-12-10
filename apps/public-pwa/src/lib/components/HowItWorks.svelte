<script lang="ts">
import { ModalDialog } from "@final-third/ui";

interface Props {
  open: boolean;
  onClose: () => void;
}

let { open, onClose }: Props = $props();
</script>

<ModalDialog {open} title="How this works" onclose={onClose}>
  <ul class="how">
    <li>No account. No name.</li>
    <li>Others can read your dua and say Ameen.</li>
    <li>They see your city unless you hide it.</li>
    <li>AI checks every dua before it is posted. Sometimes a moderator does too.</li>
    <li>It stays up for 48 hours. You can delete it any time in My Duas.</li>
  </ul>
</ModalDialog>

<style>
  .how {
    margin: 0;
    padding-left: 18px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    font-size: 0.9rem;
    line-height: 1.5;
    color: var(--fg-secondary);
  }
</style>
