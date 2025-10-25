import { useState, useEffect } from "react";
import axios from "axios";
import { API } from "../App";
import Layout from "./Layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Search, Plus, Edit, Trash2, Book } from "lucide-react";

function Books({ user, onLogout }) {
  const [books, setBooks] = useState([]);
  const [filteredBooks, setFilteredBooks] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingBook, setEditingBook] = useState(null);
  const [formData, setFormData] = useState({
    title: "",
    author: "",
    isbn: "",
    genre: "",
    total_copies: 1
  });

  useEffect(() => {
    fetchBooks();
  }, []);

  useEffect(() => {
    if (search) {
      const filtered = books.filter((book) =>
        book.title.toLowerCase().includes(search.toLowerCase()) ||
        book.author.toLowerCase().includes(search.toLowerCase()) ||
        book.isbn.toLowerCase().includes(search.toLowerCase()) ||
        book.genre.toLowerCase().includes(search.toLowerCase())
      );
      setFilteredBooks(filtered);
    } else {
      setFilteredBooks(books);
    }
  }, [search, books]);

  const fetchBooks = async () => {
    try {
      const token = localStorage.getItem("token");
      const response = await axios.get(`${API}/books`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setBooks(response.data);
      setFilteredBooks(response.data);
    } catch (error) {
      toast.error("Failed to load books");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem("token");
      if (editingBook) {
        await axios.put(`${API}/books/${editingBook.id}`, formData, {
          headers: { Authorization: `Bearer ${token}` }
        });
        toast.success("Book updated successfully");
      } else {
        await axios.post(`${API}/books`, formData, {
          headers: { Authorization: `Bearer ${token}` }
        });
        toast.success("Book added successfully");
      }
      setDialogOpen(false);
      resetForm();
      fetchBooks();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Operation failed");
    }
  };

  const handleDelete = async (bookId) => {
    if (!window.confirm("Are you sure you want to delete this book?")) return;
    
    try {
      const token = localStorage.getItem("token");
      await axios.delete(`${API}/books/${bookId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success("Book deleted successfully");
      fetchBooks();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to delete book");
    }
  };

  const openEditDialog = (book) => {
    setEditingBook(book);
    setFormData({
      title: book.title,
      author: book.author,
      isbn: book.isbn,
      genre: book.genre,
      total_copies: book.total_copies
    });
    setDialogOpen(true);
  };

  const resetForm = () => {
    setEditingBook(null);
    setFormData({
      title: "",
      author: "",
      isbn: "",
      genre: "",
      total_copies: 1
    });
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
            <h1 className="text-4xl font-bold text-gray-800 mb-2" style={{ fontFamily: 'Playfair Display' }} data-testid="books-title">
              Book Management
            </h1>
            <p className="text-gray-600">Manage your library collection</p>
          </div>
          <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetForm(); }}>
            <DialogTrigger asChild>
              <Button className="bg-teal-600 hover:bg-teal-700" data-testid="add-book-button">
                <Plus className="w-4 h-4 mr-2" />
                Add Book
              </Button>
            </DialogTrigger>
            <DialogContent data-testid="book-dialog" aria-describedby="book-form-description">
              <DialogHeader>
                <DialogTitle>{editingBook ? "Edit Book" : "Add New Book"}</DialogTitle>
              </DialogHeader>
              <p id="book-form-description" className="sr-only">
                {editingBook ? "Edit book details including title, author, ISBN, genre, and copies" : "Add a new book to the library with title, author, ISBN, genre, and number of copies"}
              </p>
              <form onSubmit={handleSubmit} className="space-y-4" data-testid="book-form">
                <div className="space-y-2">
                  <Label htmlFor="title">Title</Label>
                  <Input
                    id="title"
                    data-testid="book-title-input"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="author">Author</Label>
                  <Input
                    id="author"
                    data-testid="book-author-input"
                    value={formData.author}
                    onChange={(e) => setFormData({ ...formData, author: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="isbn">ISBN</Label>
                  <Input
                    id="isbn"
                    data-testid="book-isbn-input"
                    value={formData.isbn}
                    onChange={(e) => setFormData({ ...formData, isbn: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="genre">Genre</Label>
                  <Input
                    id="genre"
                    data-testid="book-genre-input"
                    value={formData.genre}
                    onChange={(e) => setFormData({ ...formData, genre: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="copies">Total Copies</Label>
                  <Input
                    id="copies"
                    data-testid="book-copies-input"
                    type="number"
                    min="1"
                    value={formData.total_copies}
                    onChange={(e) => setFormData({ ...formData, total_copies: parseInt(e.target.value) })}
                    required
                  />
                </div>
                <Button type="submit" data-testid="book-submit-button" className="w-full bg-teal-600 hover:bg-teal-700">
                  {editingBook ? "Update Book" : "Add Book"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        <Card className="border-0 shadow-lg">
          <CardHeader>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
              <Input
                data-testid="search-books-input"
                placeholder="Search by title, author, ISBN, or genre..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10 h-12"
              />
            </div>
          </CardHeader>
          <CardContent>
            {filteredBooks.length === 0 ? (
              <div className="text-center py-12" data-testid="no-books-message">
                <Book className="w-16 h-16 mx-auto text-gray-300 mb-4" />
                <p className="text-gray-500">No books found</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" data-testid="books-grid">
                {filteredBooks.map((book) => (
                  <Card key={book.id} className="card-hover" data-testid={`book-card-${book.id}`}>
                    <CardHeader>
                      <CardTitle className="text-lg line-clamp-1">{book.title}</CardTitle>
                      <p className="text-sm text-gray-600">by {book.author}</p>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="space-y-1 text-sm">
                        <p className="text-gray-600"><span className="font-medium">ISBN:</span> {book.isbn}</p>
                        <p className="text-gray-600"><span className="font-medium">Genre:</span> {book.genre}</p>
                        <p className="text-gray-600">
                          <span className="font-medium">Copies:</span> {book.available_copies}/{book.total_copies}
                        </p>
                      </div>
                      <div className="flex gap-2 pt-2">
                        <Button
                          onClick={() => openEditDialog(book)}
                          data-testid={`edit-book-${book.id}`}
                          variant="outline"
                          size="sm"
                          className="flex-1"
                        >
                          <Edit className="w-4 h-4 mr-1" />
                          Edit
                        </Button>
                        <Button
                          onClick={() => handleDelete(book.id)}
                          data-testid={`delete-book-${book.id}`}
                          variant="outline"
                          size="sm"
                          className="flex-1 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="w-4 h-4 mr-1" />
                          Delete
                        </Button>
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

export default Books;
