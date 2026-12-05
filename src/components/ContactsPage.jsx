import { useState } from "react";
import { Pencil, Plus, Trash2, Users, X } from "lucide-react";

import { computeContactBalances } from "../utils/ledger";

const KIND_LABELS = {
  customer: "Customer",
  supplier: "Supplier",
  both: "Customer & supplier",
};

export default function ContactsPage({
  contacts,
  transactions,
  money,
  onSaveContact,
  onDeleteContact,
}) {
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [name, setName] = useState("");
  const [kind, setKind] = useState("customer");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");

  const rows = computeContactBalances(contacts, transactions).sort((a, b) =>
    a.name.localeCompare(b.name)
  );

  const owedToYou = rows.reduce((sum, row) => sum + row.owedToYou, 0);
  const youOwe = rows.reduce((sum, row) => sum + row.youOwe, 0);

  function openCreate() {
    setEditingId(null);
    setName("");
    setKind("customer");
    setPhone("");
    setNote("");
    setShowModal(true);
  }

  function openEdit(contact) {
    setEditingId(contact.id);
    setName(contact.name);
    setKind(contact.kind || "customer");
    setPhone(contact.phone || "");
    setNote(contact.note || "");
    setShowModal(true);
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!name.trim()) return;

    onSaveContact({
      id: editingId || crypto.randomUUID(),
      name: name.trim(),
      kind,
      phone: phone.trim(),
      note: note.trim(),
    });
    setShowModal(false);
  }

  return (
    <main className="main" id="contacts-page">
      <header className="page-header">
        <div>
          <p className="welcome">People &amp; balances</p>
          <h2>Contacts</h2>
          <p className="page-subtitle">
            Customers and suppliers, including money still unpaid.
          </p>
        </div>

        <div className="report-controls">
          <button type="button" className="add-button" onClick={openCreate}>
            <Plus size={18} />
            Add contact
          </button>
        </div>
      </header>

      <section className="overview">
        <div className="stats">
          <div className="stat-card">
            <div className="stat-top">
              <span>Owed to you</span>
              <Users size={19} />
            </div>
            <h1 className="income-stat">{money(owedToYou)}</h1>
            <small>Unpaid income linked to a contact</small>
          </div>
          <div className="stat-card">
            <div className="stat-top">
              <span>You owe</span>
              <Users size={19} />
            </div>
            <h1 className="expense-stat">{money(youOwe)}</h1>
            <small>Unpaid expenses linked to a contact</small>
          </div>
          <div className="stat-card">
            <div className="stat-top">
              <span>Contacts</span>
              <Users size={19} />
            </div>
            <h1>{contacts.length}</h1>
            <small>Saved customers and suppliers</small>
          </div>
        </div>
      </section>

      <section className="activity">
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>NAME</th>
                <th>TYPE</th>
                <th>OWED TO YOU</th>
                <th>YOU OWE</th>
                <th>ENTRIES</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rows.length > 0 ? (
                rows.map((contact) => (
                  <tr key={contact.id}>
                    <td className="transaction-name">
                      <strong>{contact.name}</strong>
                      {(contact.phone || contact.note) && (
                        <span className="entry-meta">
                          {[contact.phone, contact.note].filter(Boolean).join(" · ")}
                        </span>
                      )}
                    </td>
                    <td>{KIND_LABELS[contact.kind] || KIND_LABELS.customer}</td>
                    <td className="income-amount">{money(contact.owedToYou)}</td>
                    <td className="expense-amount">{money(contact.youOwe)}</td>
                    <td>{contact.transactionCount}</td>
                    <td>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="edit-button"
                          onClick={() => openEdit(contact)}
                          aria-label={`Edit ${contact.name}`}
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          className="delete-button"
                          onClick={() => onDeleteContact(contact.id)}
                          aria-label={`Delete ${contact.name}`}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="6" className="empty">
                    <div className="empty-icon">
                      <Users size={23} />
                    </div>
                    <strong>No contacts yet</strong>
                    <span>
                      Add a customer or supplier, then link them when you record a sale or a bill.
                    </span>
                    <button
                      type="button"
                      className="empty-add-button"
                      onClick={openCreate}
                    >
                      <Plus size={16} />
                      Add contact
                    </button>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="transaction-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-heading">
              <div>
                <h3>{editingId ? "Edit contact" : "Add contact"}</h3>
                <p>Use this name when you record money they owe you, or money you owe them.</p>
              </div>
              <button
                type="button"
                className="close-button"
                onClick={() => setShowModal(false)}
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <label htmlFor="contact-name">Name</label>
              <input
                id="contact-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Ade Stores"
                required
              />

              <label htmlFor="contact-kind">Type</label>
              <select
                id="contact-kind"
                value={kind}
                onChange={(e) => setKind(e.target.value)}
              >
                <option value="customer">Customer</option>
                <option value="supplier">Supplier</option>
                <option value="both">Customer & supplier</option>
              </select>

              <label htmlFor="contact-phone">Phone (optional)</label>
              <input
                id="contact-phone"
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Phone number"
              />

              <label htmlFor="contact-note">Note (optional)</label>
              <input
                id="contact-note"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Pays by transfer"
              />

              <button type="submit" className="submit-button">
                {editingId ? "Update contact" : "Save contact"}
              </button>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
