def main() -> None:
    """Run the local LazyAccountant server."""
    import uvicorn

    uvicorn.run("lazyaccountant.main:app", host="127.0.0.1", port=8000, reload=False)
