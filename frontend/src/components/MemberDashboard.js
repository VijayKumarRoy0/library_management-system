import { useState, useEffect } from "react";
import axios from "axios";
import { API } from "../App";
import Layout from "./Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { BookOpen, Search, Clock, CheckCircle } from "lucide-react";

function MemberDashboard({ user, onLogout }) {
  const [myIssues, setMyIssues] = useState([]);
  const [books, setBooks] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const token = localStorage.getItem("token");
      const [issuesRes, booksRes] = await Promise.all([
        axios.get(`${API}/issues/my`, { headers: { Authorization: `Bearer ${token}` } }),
        axios.get(`${API}/books`, { headers: { Authorization: `Bearer ${token}` } })
      ]);
      setMyIssues(issuesRes.data);
      setBooks(booksRes.data);
    } catch (error) {
      toast.error("Failed to load data");
    } finally {
      setLoading(false);
    }
  };

  const filteredBooks = books.filter((book) =>
    book.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    book.author.toLowerCase().includes(searchTerm.toLowerCase()) ||
    book.genre.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const activeIssues = myIssues.filter((i) => i.status === "issued");
  const returnedIssues = myIssues.filter((i) => i.status === "returned");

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
        <div>
          <h1 className="text-4xl font-bold text-gray-800 mb-2" style={{ fontFamily: 'Playfair Display' }} data-testid="member-dashboard-title">
            Welcome, {user?.name}!
          </h1>
          <p className="text-gray-600">Explore our collection and manage your issued books</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card className="card-hover border-0 shadow-lg" data-testid="active-issues-card">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-gray-600">Active Issues</CardTitle>
              <Clock className="w-5 h-5 text-blue-600" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-gray-800" data-testid="active-issues-count">{activeIssues.length}</div>
            </CardContent>
          </Card>
          <Card className="card-hover border-0 shadow-lg" data-testid="returned-books-card">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-gray-600">Books Returned</CardTitle>
              <CheckCircle className="w-5 h-5 text-green-600" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-gray-800" data-testid="returned-books-count">{returnedIssues.length}</div>
            </CardContent>
          </Card>
          <Card className="card-hover border-0 shadow-lg" data-testid="fines-card">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-gray-600">Fines Owed</CardTitle>
              <span className="text-2xl">💰</span>
            </CardHeader>
            <CardContent>
              <div className={`text-3xl font-bold ${user?.fines_owed > 0 ? 'text-red-600' : 'text-green-600'}`} data-testid="fines-amount">
                ${user?.fines_owed?.toFixed(2) || '0.00'}
              </div>
            </CardContent>
          </Card>
        </div>

        {activeIssues.length > 0 && (
          <Card className="border-0 shadow-lg">
            <CardHeader>
              <CardTitle>My Issued Books</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3" data-testid="issued-books-list">
                {activeIssues.map((issue) => (
                  <div key={issue.id} className="flex justify-between items-center p-4 bg-gray-50 rounded-lg" data-testid={`issued-book-${issue.id}`}>
                    <div>
                      <p className="font-medium text-gray-800">{issue.book?.title}</p>
                      <p className="text-sm text-gray-600">by {issue.book?.author}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm text-gray-600">Due: {new Date(issue.due_date).toLocaleDateString()}</p>
                      {new Date() > new Date(issue.due_date) && (
                        <span className="text-xs text-red-600 font-semibold">OVERDUE</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        <Card className="border-0 shadow-lg">
          <CardHeader>
            <CardTitle>Browse Books</CardTitle>
            <div className="relative mt-4">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
              <Input
                data-testid="search-books-input"
                placeholder="Search by title, author, or genre..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 h-12"
              />
            </div>
          </CardHeader>
          <CardContent>
            {filteredBooks.length === 0 ? (
              <div className="text-center py-12" data-testid="no-books-found">
                <BookOpen className="w-16 h-16 mx-auto text-gray-300 mb-4" />
                <p className="text-gray-500">No books found</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" data-testid="books-catalog">
                {filteredBooks.map((book) => (
                  <Card key={book.id} className="card-hover" data-testid={`book-${book.id}`}>
                    <CardHeader>
                      <CardTitle className="text-lg line-clamp-1">{book.title}</CardTitle>
                      <p className="text-sm text-gray-600">by {book.author}</p>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      <p className="text-sm text-gray-600"><span className="font-medium">Genre:</span> {book.genre}</p>
                      <p className="text-sm text-gray-600"><span className="font-medium">ISBN:</span> {book.isbn}</p>
                      <div className="pt-2">
                        {book.available_copies > 0 ? (
                          <span className="text-sm font-medium text-green-600">
                            ✓ {book.available_copies} Available
                          </span>
                        ) : (
                          <span className="text-sm font-medium text-red-600">✗ Not Available</span>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}

export default MemberDashboard;
