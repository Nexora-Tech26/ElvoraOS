// Reparent the existing actors without duplicating notifications.
export function capture(actor) {
    const parent = actor?.get_parent();
    if (!parent)
        return null;
    const index = parent.get_children().indexOf(actor);
    return index >= 0 ? {actor, parent, index} : null;
}

export function detach(record) {
    if (record?.actor.get_parent() === record.parent)
        record.parent.remove_child(record.actor);
}

export function restore(record) {
    if (!record)
        return;
    const {actor, parent, index} = record;
    const current = actor.get_parent();
    if (current === parent)
        return;
    current?.remove_child(actor);
    parent.insert_child_at_index(actor, Math.min(index, parent.get_n_children()));
}
