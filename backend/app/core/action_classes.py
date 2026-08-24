"""Registry of governed agent action classes and their autonomy ceilings.

An *action class* groups agent actions that share one risk profile (for
example "money_movement" or "fab_release"). Each class carries a hard
autonomy ceiling that no per-agent policy may exceed, regardless of track
record. Ceilings are law; per-agent levels are earned configuration.
"""

from __future__ import annotations

from dataclasses import dataclass

AUTONOMY_LEVELS: tuple[str, ...] = ("manual", "propose", "auto", "silent")

DEFAULT_AUTONOMY_LEVEL = "manual"


@dataclass(frozen=True)
class ActionClassSpec:
    """Static definition of a governed action class."""

    key: str
    label: str
    description: str
    ceiling: str


ACTION_CLASSES: dict[str, ActionClassSpec] = {
    spec.key: spec
    for spec in (
        ActionClassSpec(
            key="doc_filing",
            label="Document filing & evidence",
            description="Filing photos, certs, and documents into project records.",
            ceiling="silent",
        ),
        ActionClassSpec(
            key="status_update",
            label="Status updates",
            description="Task and phase status changes inside the workspace.",
            ceiling="silent",
        ),
        ActionClassSpec(
            key="qc_check",
            label="Quality-control checks",
            description="Running parts checks, fit checks, and evidence review.",
            ceiling="silent",
        ),
        ActionClassSpec(
            key="invoice_draft",
            label="Invoice drafts",
            description="Drafting invoices from milestones. Drafting only — sending is external_send.",
            ceiling="silent",
        ),
        ActionClassSpec(
            key="proposal_draft",
            label="Proposal drafts",
            description="Drafting bids and proposals for review.",
            ceiling="silent",
        ),
        ActionClassSpec(
            key="permit_follow_up",
            label="Permit follow-ups",
            description="Status checks and cadence messages to authorities.",
            ceiling="auto",
        ),
        ActionClassSpec(
            key="po_small",
            label="Small purchase orders",
            description="Repeat-vendor purchase orders under the configured threshold.",
            ceiling="auto",
        ),
        ActionClassSpec(
            key="external_send",
            label="External sends",
            description="Anything leaving the company: client email, submittals, invoice sends.",
            ceiling="auto",
        ),
        ActionClassSpec(
            key="money_movement",
            label="Money movement",
            description="Ledger writes and payment execution. Never silent.",
            ceiling="auto",
        ),
        ActionClassSpec(
            key="fab_release",
            label="Fabrication releases",
            description="Anything that puts steel in motion. Always requires a human decision.",
            ceiling="propose",
        ),
    )
}


def level_rank(level: str) -> int:
    """Return the ordering rank of an autonomy level."""
    try:
        return AUTONOMY_LEVELS.index(level)
    except ValueError as exc:
        raise ValueError(f"unknown autonomy level: {level}") from exc


def get_action_class(key: str) -> ActionClassSpec:
    """Return the spec for an action class or raise ValueError."""
    spec = ACTION_CLASSES.get(key)
    if spec is None:
        raise ValueError(f"unknown action class: {key}")
    return spec


def is_level_allowed(action_class: str, level: str) -> bool:
    """Whether a level is at or below the class ceiling."""
    spec = get_action_class(action_class)
    return level_rank(level) <= level_rank(spec.ceiling)
