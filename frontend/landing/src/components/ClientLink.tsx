'use client';
// Next 16 không còn đánh dấu next/link là client reference khi import từ Server Component, nên truyền `as={Link}`
// thẳng cho Button (client) sẽ lỗi "Functions cannot be passed directly to Client Components".
// Server Component dùng bản re-export này thay cho next/link.
import Link from 'next/link';

export default Link;
