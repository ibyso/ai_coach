from typing import Annotated
from fastapi import Depends, Request
from langgraph.graph.state import CompiledStateGraph


def get_study_graph(request: Request) -> CompiledStateGraph:
    """lifespan에서 만들어 둔 학습코치 그래프 yield 시킨 거"""
    return request.state.study_graph


StudyGraph = Annotated[CompiledStateGraph, Depends(get_study_graph)]
