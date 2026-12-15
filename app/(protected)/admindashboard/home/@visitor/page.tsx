
import TempleteCart from '@/components/TempleteCart'
import { db } from '@/lib/db'
import { getActiveGpProfileId, withGpScope } from '@/lib/gp-context'
import React from 'react'
import { FaUsers } from 'react-icons/fa';
const page = async () => {
    const gpProfileId = await getActiveGpProfileId();

    const visitor = await db.visitor.findFirst({ where: withGpScope({}, gpProfileId), select: { totalVisitors: true } })

    const stat = {
        title: "Total Visitors",
        value: visitor?.totalVisitors || 0,
        icon: FaUsers,
        change: "+10%",
        color: "text-orange-500",
    }



    return (
        <TempleteCart stat={stat} />
    )
}

export default page