"use client"
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { db } from '@/config/firebase'
import { collection, getDocs, addDoc, updateDoc, deleteDoc, doc, query, where, serverTimestamp } from 'firebase/firestore'
import { useAuth } from '@/context/AuthContext'
import { PlusIcon, MagnifyingGlassIcon, PencilIcon, TrashIcon, ArrowLeftIcon, CheckIcon } from '@heroicons/react/24/outline'

interface Note {
  id: string
  title: string
  content: string
  createdAt: Date
  updatedAt: Date
  createdBy: string
}

export default function NotesPage() {
  const router = useRouter()
  const { user, loading: authLoading } = useAuth()
  const [notes, setNotes] = useState<Note[]>([])
  const [searchTerm, setSearchTerm] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [mode, setMode] = useState<'list' | 'new' | 'edit'>('list')
  const [currentNote, setCurrentNote] = useState<Note | null>(null)
  const [formData, setFormData] = useState({
    title: '',
    content: ''
  })
  const [error, setError] = useState('')

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login')
    } else if (user) {
      fetchNotes()
    }
  }, [user, authLoading, router])

  const fetchNotes = async () => {
    if (!user?.uid) return
    
    setIsLoading(true)
    setError('')
    
    try {
      const notesCollection = collection(db, 'notes')
      const q = query(notesCollection, where('createdBy', '==', user.uid))
      const querySnapshot = await getDocs(q)
      
      const notesData = querySnapshot.docs.map(doc => {
        const data = doc.data()
        return {
          id: doc.id,
          title: data.title || '',
          content: data.content || '',
          createdAt: data.createdAt?.toDate() || new Date(),
          updatedAt: data.updatedAt?.toDate() || new Date(),
          createdBy: data.createdBy || user.uid
        }
      }) as Note[]
      
      setNotes(notesData)
    } catch (error) {
      console.error('Firestore error:', error)
      setError('Failed to load notes. Please try again or check your permissions.')
    } finally {
      setIsLoading(false)
    }
  }

  const handleCreateNew = () => {
    setMode('new')
    setCurrentNote(null)
    setFormData({ title: '', content: '' })
    setError('')
  }

  const handleEdit = (note: Note) => {
    setMode('edit')
    setCurrentNote(note)
    setFormData({
      title: note.title,
      content: note.content
    })
    setError('')
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!formData.title.trim()) {
      setError('Title is required')
      return
    }

    if (!user?.uid) {
      setError('You must be logged in to perform this action')
      return
    }

    try {
      if (mode === 'new') {
        await addDoc(collection(db, 'notes'), {
          title: formData.title,
          content: formData.content,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          createdBy: user.uid
        })
      } else if (mode === 'edit' && currentNote) {
        await updateDoc(doc(db, 'notes', currentNote.id), {
          title: formData.title,
          content: formData.content,
          updatedAt: serverTimestamp()
        })
      }
      
      await fetchNotes()
      setMode('list')
    } catch (error) {
      console.error('Error saving note:', error)
      setError(`Failed to save note: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  const handleDelete = async (noteId: string) => {
    if (!window.confirm('Are you sure you want to delete this note?')) return
    
    try {
      await deleteDoc(doc(db, 'notes', noteId))
      await fetchNotes()
    } catch (error) {
      console.error('Error deleting note:', error)
      setError(`Failed to delete note: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  const filteredNotes = notes.filter(note =>
    note.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    note.content.toLowerCase().includes(searchTerm.toLowerCase())
  )

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p>Redirecting to login...</p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-4 md:p-8">
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8">
          <h1 className="text-3xl font-bold text-slate-800 mb-4 md:mb-0">
            {mode === 'list' ? 'নোটস (Notes)' : mode === 'new' ? 'নতুন নোট তৈরি করুন' : 'নোট সম্পাদনা করুন'}
          </h1>
          
          {mode === 'list' ? (
            <div className="flex flex-col sm:flex-row gap-4 w-full md:w-auto">
              <div className="relative flex-grow max-w-md">
                <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search notes..."
                  className="w-full pl-10 pr-4 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              <button
                onClick={handleCreateNew}
                className="flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg transition shadow-md whitespace-nowrap"
              >
                <PlusIcon className="h-5 w-5" />
                নতুন নোট
              </button>
            </div>
          ) : (
            <button
              onClick={() => setMode('list')}
              className="flex items-center gap-2 text-slate-600 hover:text-indigo-600 transition"
            >
              <ArrowLeftIcon className="h-5 w-5" />
              Back to all notes
            </button>
          )}
        </div>

        {error && (
          <div className="bg-red-50 text-red-600 p-3 rounded-lg mb-6">
            {error}
          </div>
        )}

        {isLoading ? (
          <div className="flex justify-center items-center h-64">
            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-500"></div>
          </div>
        ) : mode === 'list' ? (
          filteredNotes.length === 0 ? (
            <div className="bg-white rounded-xl shadow-sm p-8 text-center">
              <h3 className="text-lg font-medium text-slate-700 mb-2">
                {searchTerm ? 'No matching notes found' : 'No notes yet'}
              </h3>
              <p className="text-slate-500 mb-4">
                {searchTerm ? 'Try a different search term' : 'Create your first note to get started'}
              </p>
              <button
                onClick={handleCreateNew}
                className="inline-flex items-center gap-2 text-indigo-600 hover:text-indigo-800 font-medium"
              >
                <PlusIcon className="h-5 w-5" />
                Create a new note
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredNotes
                .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
                .map((note) => (
                  <div key={note.id} className="bg-white rounded-xl shadow-sm hover:shadow-md transition overflow-hidden flex flex-col">
                    <div className="p-6 flex-grow">
                      <h3 className="text-xl font-semibold text-slate-800 mb-2 line-clamp-2">
                        {note.title}
                      </h3>
                      <p className="text-slate-600 mb-4 line-clamp-4">{note.content}</p>
                      <p className="text-sm text-slate-400">
                        Last updated: {note.updatedAt.toLocaleDateString()}
                      </p>
                    </div>
                    <div className="border-t border-slate-100 px-4 py-3 flex justify-end gap-2">
                      <button
                        onClick={() => handleEdit(note)}
                        className="p-2 text-slate-500 hover:text-indigo-600 rounded-full hover:bg-slate-100 transition"
                        title="Edit"
                      >
                        <PencilIcon className="h-5 w-5" />
                      </button>
                      <button
                        onClick={() => handleDelete(note.id)}
                        className="p-2 text-slate-500 hover:text-red-600 rounded-full hover:bg-slate-100 transition"
                        title="Delete"
                      >
                        <TrashIcon className="h-5 w-5" />
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          )
        ) : (
          <div className="bg-white rounded-xl shadow-sm p-6 md:p-8">
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-1">
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  শিরোনাম (Title) <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  name="title"
                  value={formData.title}
                  onChange={(e) => setFormData({...formData, title: e.target.value})}
                  className="w-full px-4 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  placeholder="Note title"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  বিস্তারিত (Content)
                </label>
                <textarea
                  name="content"
                  rows={8}
                  className="w-full px-4 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  value={formData.content}
                  onChange={(e) => setFormData({...formData, content: e.target.value})}
                  placeholder="Write your note here..."
                />
              </div>

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setMode('list')}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg transition flex items-center gap-2"
                >
                  <CheckIcon className="h-5 w-5" />
                  {mode === 'new' ? 'Save Note' : 'Update Note'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  )
}