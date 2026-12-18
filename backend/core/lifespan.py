from contextlib import asynccontextmanager
from fastapi import FastAPI
from langchain_openai import OpenAIEmbeddings
from langchain.chat_models import init_chat_model
from core.config import get_settings
from graphs.coach.ingest import build_chunks
from graphs.coach.graph import build_graph
from graphs.coach.nodes import Deps
from langchain_community.document_loaders import PyPDFLoader
from repository.chunk_repository import ChunkRepository
from repository.document_repository import DocumentRepository
from repository.exam_repository import ExamRepository

# InMemoryVector => Oracle
from langgraph_oracledb.checkpoint.oracle import OracleSaver
from langchain_oracledb.vectorstores import OracleVS, DistanceStrategy

from repository.database import SessionLocal, create_oracle_pool
from repository.chunk_repository import VECTOR_TABLE
import os
from services import document_service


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

    # SQLAlchemy pool 지원 함 => 기본작업

    # LangChain, LangGraph 용
    pool = create_oracle_pool()

    # documents = build_chunks(PyPDFLoader(s.pdf_path).load())
    # 벡터DB 초기화
    vector_store = OracleVS(
        pool, embedding, VECTOR_TABLE, distance_strategy=DistanceStrategy.COSINE
    )

    checkpointer = OracleSaver(conn=pool)
    checkpointer.setup()

    # print(f"[study_graph] 준비 완료 : 조각 {len(documents)} 개")

    document_repo = DocumentRepository(SessionLocal)
    chunk_repo = ChunkRepository(SessionLocal, vector_store)
    exam_repo = ExamRepository(SessionLocal)

    study_graph = build_graph(Deps(llm, chunk_repo), checkpointer)

    # 연습용 기본 pdf, 실제로 안 쓰면 지움
    # if s.pdf_path and os.path.exists(s.pdf_path) and not document_repo.list():
    #     record = document_service.register_path(s.pdf_path, document_repo, chunk_repo)
    #     print(f"기본 자료 등록 : id={record.id}, {record.filename}")

    yield {
        "study_graph": study_graph,
        "document_repo": document_repo,
        "chunk_repo": chunk_repo,
        "exam_repo": exam_repo,
    }

    # 종료작업
    pool.close()
    print("서버 종료")
