import os
import json
from pathlib import Path

# Try to import advanced libs, fallback to simple ones
try:
    import chromadb
    from sentence_transformers import SentenceTransformer
    HAS_VECTOR_DB = True
except ImportError:
    HAS_VECTOR_DB = False

class VectorStore:
    def __init__(self, persist_directory="D:/Programmer/Projects/Monarch-AI/data/vector_db"):
        self.persist_dir = Path(persist_directory)
        self.persist_dir.mkdir(parents=True, exist_ok=True)
        self.client = None
        self.collection = None
        self.model = None
        
        if HAS_VECTOR_DB:
            try:
                self.client = chromadb.PersistentClient(path=str(self.persist_dir))
                self.collection = self.client.get_or_create_collection(name="monarch_core")
                self.model = SentenceTransformer('all-MiniLM-L6-v2')
                print("[VECTOR] ChromaDB + SentenceTransformer ready.")
            except Exception as e:
                print(f"[VECTOR] Advanced init failed: {e}")
                HAS_VECTOR_DB = False

    def add_document(self, text, metadata, doc_id):
        if HAS_VECTOR_DB and self.collection:
            self.collection.add(
                documents=[text],
                metadatas=[metadata],
                ids=[doc_id]
            )
        else:
            # Simple fallback: Save as JSON file
            storage_path = self.persist_dir / "simple_index.json"
            data = {}
            if storage_path.exists():
                try:
                    data = json.loads(storage_path.read_text(encoding='utf-8'))
                except: pass
            
            data[doc_id] = {"text": text, "metadata": metadata}
            storage_path.write_text(json.dumps(data, ensure_ascii=False), encoding='utf-8')

    def query(self, text, n_results=3):
        if HAS_VECTOR_DB and self.collection:
            results = self.collection.query(
                query_texts=[text],
                n_results=n_results
            )
            return results['documents'][0] if results['documents'] else []
        else:
            # Simple fallback: Keyword match
            storage_path = self.persist_dir / "simple_index.json"
            if not storage_path.exists():
                return []
            
            try:
                data = json.loads(storage_path.read_text(encoding='utf-8'))
                query_words = text.lower().split()
                scored = []
                for k, v in data.items():
                    content = v['text'].lower()
                    score = sum(1 for w in query_words if w in content)
                    if score > 0:
                        scored.append((score, v['text']))
                
                scored.sort(key=lambda x: x[0], reverse=True)
                return [s[1] for s in scored[:n_results]]
            except:
                return []

if __name__ == "__main__":
    vs = VectorStore()
    vs.add_document("Monarch AI is a powerful assistant.", {"source": "test"}, "id1")
    print(vs.query("Who is Monarch AI?"))
