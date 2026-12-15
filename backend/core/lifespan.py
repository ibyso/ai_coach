from contextlib import asynccontextmanager
from fastapi import FastAPI
from langchain_openai import OpenAIEmbeddings
from langchain.chat_models import init_chat_model
from core.config import get_settings
from langchain_core.vectorstores import InMemoryVectorStore
from graphs.coach.ingest import build_chunks
from graphs.coach.graph import build_graph
from graphs.coach.nodes import Deps
from langchain_community.document_loaders import PyPDFLoader
from langgraph.checkpoint.memory import InMemorySaver


@asynccontextmanager
async def lifespan(app: FastAPI):
    """애플리케이션 전체의 시작과 종료 관리"""
    print("서버 시작")

    s = get_settings()

    # LLM 초기화
    llm = init_chat_model(model=s.openai_model, api_key=s.openai_api_key)
    embedding = OpenAIEmbeddings(
        model=s.openai_embedding_model, api_key=s.openai_api_key
    )

    documents = build_chunks(PyPDFLoader(s.pdf_path).load())
    # 벡터DB 초기화
    vector_store = InMemoryVectorStore(embedding)
    vector_store.add_documents(documents)

    study_graph = build_graph(Deps(llm, vector_store, documents), InMemorySaver())
    print(f"[study_graph] 준비 완료 : 조각 {len(documents)} 개")

    yield {"study_graph": study_graph}

    # 종료작업

    print("서버 종료")
