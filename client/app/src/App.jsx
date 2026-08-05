import { useEffect, useState } from 'react'
import './App.css'

function App() {
  const [books, setBook] = useState([]);
  const [title, setTitle] = useState('');
  const [releaseYear, setReleaseYear] = useState('');
  const [newTitle, setNewTitle] = useState('');

  useEffect(() => {
    fetchBooks();
  }, []);

  const fetchBooks = async() => {
    try {
      const response = await fetch('http://127.0.0.1:8000/api/books/');
      const data = await response.json();
      setBook(data);
      console.log(data);
    } catch (error) {
      console.error('Error fetching books:', error);
    }
  };

  const addBook = async () => {
    const bookData = {
      title: title,
      release_year: releaseYear,
    };
    try {
      const response = await fetch('http://127.0.0.1:8000/api/books/create/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ title, release_year: releaseYear }),
      });
      const data = await response.json();
      setBook((prev) => [...prev, data]);
      setTitle('');
      setReleaseYear('');
    } catch (error) {
      console.error('Error adding book:', error);
    }
  };

  const updateTitle = async (pk, release_year) => {
    const bookData = {
      title: newTitle,
      release_year: release_year,
    };
    try {
      const response = await fetch(`http://127.0.0.1:8000/api/books/${pk}/`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(bookData),
      });
      const data = await response.json();
      setBook((prev) => prev.map((book) => (book.id === pk ? data : book)));
    } catch (error) {
      console.error('Error updating book:', error);
    }
  };

  const deleteBook = async (pk) => {
    try {
      await fetch(`http://127.0.0.1:8000/api/books/${pk}/`, {
        method: 'DELETE',
      });
      setBook((prev) => prev.filter((book) => book.id !== pk));
    } catch (error) {
      console.error('Error deleting book:', error);
    }
  };

  return (
    <>
     <h1>Book Website</h1>
     <div>  
      <input type="text" placeholder="Book Title " 
      onChange={(e) => setTitle(e.target.value)}/>

      <input type="number" placeholder="Release Date " 
      onChange={(e) => setReleaseYear(e.target.value)}/>

      <button onClick={addBook}>Add Book</button> 

     </div>
     {books.map((book) => (
      <div key={book.id}>
        <h2>{book.title}</h2>
        <p>Release Date: {book.release_year}</p>
        <input 
          type="text" placeholder="New Book Title "
          onChange={(e) => setNewTitle(e.target.value)}
        />
        <button onClick={() => updateTitle(book.id, book.release_year)}>Change Title</button>
        <button onClick={() => deleteBook(book.id)}>Delete Book</button>
      </div>
     ))}
    </>
  )
}

export default App
