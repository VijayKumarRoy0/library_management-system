import { useState, useEffect } from "react";
import axios from "axios";
import { API } from "../App";
import Layout from "./Layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Plus, BookOpen } from "lucide-react";

function Issues({ user, onLogout }) {
  const [issues, setIssues] = useState([]);
  const [books, setBooks] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formData, setFormData] = useState({
    book_id: "",
    user_id: ""
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const token = localStorage.getItem("token");
      const [issuesRes, booksRes, membersRes] = await Promise.all([
        axios.get(`${API}/issues`, { headers: { Authorization: `Bearer ${token}` } }),
        axios.get(`${API}/books`, { headers: { Authorization: `Bearer ${token}` } }),
        axios.get(`${API}/users`, { headers: { Authorization: `Bearer ${token}` } })
      ]);
      setIssues(issuesRes.data);
      setBooks(booksRes.data);
      setMembers(membersRes.data);
    } catch (error) {
      toast.error("Failed to load data");
    } finally {
      setLoading(false);
    }
  };

  const handleIssueBook = async (e) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem("token");
      await axios.post(`${API}/issues`, formData, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success("Book issued successfully");
      setDialogOpen(false);
      setFormData({ book_id: "", user_id: "" });
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to issue book");
    }
  };

  const handleReturnBook = async (issueId) => {
    if (!window.confirm("Confirm book return?")) return;
    
    try {
      const token = localStorage.getItem("token");
      const response = await axios.post(
        `${API}/issues/return`,
        { issue_id: issueId },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success(response.data.message);
      if (response.data.fine > 0) {
        toast.warning(`Fine charged: $${response.data.fine.toFixed(2)}`);
      }
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to return book");
    }
  };

  const getStatusBadge = (issue) => {
    if (issue.status === "returned") {
      return <span className="badge badge-returned">Returned</span>;
    }
    const now = new Date();
    const dueDate = new Date(issue.due_date);
    if (now > dueDate) {
      return <span className="badge badge-overdue">Overdue</span>;
    }
    return <span className="badge badge-issued">Issued</span>;
  };

  if (loading) {
    return (
      <Layout user={user} onLogout={onLogout}>
        <div className="flex items-center justify-center h-64">
          <div className="text-xl text-gray-600">Loading...</div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout user={user} onLogout={onLogout}>
      <div className="space-y-6 fade-in">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-4xl font-bold text-gray-800 mb-2" style={{ fontFamily: 'Playfair Display' }} data-testid="issues-title">
              Issue Management
            </h1>
            <p className="text-gray-600">Issue and return books</p>
          </div>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button className="bg-teal-600 hover:bg-teal-700" data-testid="issue-book-button">
                <Plus className="w-4 h-4 mr-2" />
                Issue Book
              </Button>
            </DialogTrigger>
            <DialogContent data-testid="issue-dialog" aria-describedby="issue-form-description">
              <DialogHeader>
                <DialogTitle>Issue New Book</DialogTitle>
              </DialogHeader>
              <p id="issue-form-description" className="sr-only">
                Issue a book to a library member by selecting the book and member from the dropdowns
              </p>
              <form onSubmit={handleIssueBook} className="space-y-4" data-testid="issue-form">
                <div className="space-y-2">
                  <Label>Select Book</Label>
                  <Select value={formData.book_id} onValueChange={(value) => setFormData({ ...formData, book_id: value })} required>
                    <SelectTrigger data-testid="select-book-trigger">
                      <SelectValue placeholder="Choose a book" />
                    </SelectTrigger>
                    <SelectContent>
                      {books.filter(b => b.available_copies > 0).map((book) => (
                        <SelectItem key={book.id} value={book.id} data-testid={`book-option-${book.id}`}>
                          {book.title} - {book.author} ({book.available_copies} available)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Select Member</Label>
                  <Select value={formData.user_id} onValueChange={(value) => setFormData({ ...formData, user_id: value })} required>
                    <SelectTrigger data-testid="select-member-trigger">
                      <SelectValue placeholder="Choose a member" />
                    </SelectTrigger>
                    <SelectContent>
                      {members.map((member) => (
                        <SelectItem key={member.id} value={member.id} data-testid={`member-option-${member.id}`}>
                          {member.name} - {member.email}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Button type="submit" data-testid="issue-submit-button" className="w-full bg-teal-600 hover:bg-teal-700">
                  Issue Book
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        <Card className="border-0 shadow-lg">
          <CardHeader>
            <CardTitle>All Issues</CardTitle>
          </CardHeader>
          <CardContent>
            {issues.length === 0 ? (
              <div className="text-center py-12" data-testid="no-issues-message">
                <BookOpen className="w-16 h-16 mx-auto text-gray-300 mb-4" />
                <p className="text-gray-500">No issues found</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full" data-testid="issues-table">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Book</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Member</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Issue Date</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Due Date</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Status</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Fine</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {issues.map((issue) => (
                      <tr key={issue.id} data-testid={`issue-row-${issue.id}`}>
                        <td className="px-4 py-3 text-sm">{issue.book?.title}</td>
                        <td className="px-4 py-3 text-sm">{issue.user?.name}</td>
                        <td className="px-4 py-3 text-sm">{new Date(issue.issue_date).toLocaleDateString()}</td>
                        <td className="px-4 py-3 text-sm">{new Date(issue.due_date).toLocaleDateString()}</td>
                        <td className="px-4 py-3 text-sm">{getStatusBadge(issue)}</td>
                        <td className="px-4 py-3 text-sm">${issue.fine_amount.toFixed(2)}</td>
                        <td className="px-4 py-3 text-sm">
                          {issue.status === "issued" && (
                            <Button
                              onClick={() => handleReturnBook(issue.id)}
                              data-testid={`return-book-${issue.id}`}
                              size="sm"
                              className="bg-green-600 hover:bg-green-700"
                            >
                              Return
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}

export default Issues;
